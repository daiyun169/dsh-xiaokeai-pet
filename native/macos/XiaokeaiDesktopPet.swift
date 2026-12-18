import AppKit
import Foundation

// MARK: - Config & Protocol Models

struct PetConfig: Codable {
    var petVisible: Bool = true
    var scale: Double = 1.0
    var opacity: Double = 1.0
    var syncSessionStatus: Bool = true
    var christmasEnabled: Bool = true
    var festivalSkin: Bool = true
    var reducedMotion: Bool = false
    var x: Double? = nil
    var y: Double? = nil
}

struct IncomingCommand: Decodable {
    let type: String
    let state: String?
    let direction: String?
    let petVisible: Bool?
    let scale: Double?
    let opacity: Double?
    let syncSessionStatus: Bool?
    let christmasEnabled: Bool?
    let festivalSkin: Bool?
    let reducedMotion: Bool?
    let x: Double?
    let y: Double?
}

func emitJSON(_ dict: [String: Any]) {
    guard let data = try? JSONSerialization.data(withJSONObject: dict),
          let str = String(data: data, encoding: .utf8) else { return }
    FileHandle.standardOutput.write(Data((str + "\n").utf8))
    fflush(stdout)
}

// MARK: - Animation Definitions (mirrors v1 spritesheet: 8 cols x 11 rows, 192x208 per cell)

struct AnimSpec {
    let row: Int
    let count: Int
    let delayMs: Int
    let once: Bool
}

let ANIMATIONS: [String: AnimSpec] = [
    "idle":    AnimSpec(row: 0, count: 6, delayMs: 160, once: false),
    "right":   AnimSpec(row: 1, count: 8, delayMs: 95,  once: false),
    "left":    AnimSpec(row: 2, count: 8, delayMs: 95,  once: false),
    "wave":    AnimSpec(row: 3, count: 4, delayMs: 145, once: true),
    "jump":    AnimSpec(row: 4, count: 5, delayMs: 125, once: true),
    "failed":  AnimSpec(row: 5, count: 8, delayMs: 145, once: true),
    "waiting": AnimSpec(row: 6, count: 6, delayMs: 175, once: false),
    "working": AnimSpec(row: 7, count: 6, delayMs: 135, once: false),
    "review":  AnimSpec(row: 8, count: 6, delayMs: 155, once: true),
]

// MARK: - Sprite Loader

func loadCGImage(at path: String) -> CGImage? {
    guard let nsImage = NSImage(contentsOfFile: path) else { return nil }
    var rect = CGRect(origin: .zero, size: nsImage.size)
    return nsImage.cgImage(forProposedRect: &rect, context: nil, hints: nil)
}

// MARK: - Transparent Pet View

@MainActor
final class PetView: NSView {
    private let spriteSheet: CGImage?
    private let christmasSheet: CGImage?
    private let snowflakeImg: CGImage?
    private let cocoaImg: CGImage?
    private let starImg: CGImage?
    private let cellW: CGFloat
    private let cellH: CGFloat

    private var currentRow: Int = 0
    private var currentCol: Int = 0
    private var config = PetConfig()
    private var statusState: String = "idle"
    private var animState: String = ""
    private var frameIndex: Int = 0

    private var frameTimer: Timer?
    private var badgePhase: CGFloat = 0
    private var badgeTimer: Timer?

    // 6-State Living Idle Machine
    private enum IdleMode { case breathing, lookAround, happyHop, patrolStep, cozyCocoa, sleepyDoze }
    private var idleMode: IdleMode = .breathing
    private var lastIdlePick: String = ""
    private var lastActiveTime: TimeInterval = Date().timeIntervalSinceReferenceDate
    private var idleScheduleTimer: Timer?
    private var idleActionTimers: [Timer] = []
    private var patrolTimer: Timer?
    private var patrolHomeOrigin: NSPoint? = nil
    private var idleFxPhase: CGFloat = 0

    private var isDragging = false
    private var dragMoved = false
    private var dragStartMouse: NSPoint = .zero
    private var dragStartOrigin: NSPoint = .zero
    private var dragLastX: CGFloat = 0

    var onAction: ((String) -> Void)?
    var onPositionChanged: ((NSPoint) -> Void)?

    init(assetsDir: String, frame: NSRect) {
        let sheetPath = (assetsDir as NSString).appendingPathComponent("xiaokeai-38a063ad118e.png")
        let xmasSheetPath = (assetsDir as NSString).appendingPathComponent("xiaokeai-christmas-sheet.png")
        let snowPath = (assetsDir as NSString).appendingPathComponent("christmas/05_decorations_and_particles/pixel_snowflake.png")
        let cocoaPath = (assetsDir as NSString).appendingPathComponent("christmas/05_decorations_and_particles/hot_cocoa_mug.png")
        let starPath = (assetsDir as NSString).appendingPathComponent("christmas/05_decorations_and_particles/golden_star.png")

        self.spriteSheet = loadCGImage(at: sheetPath)
        self.christmasSheet = loadCGImage(at: xmasSheetPath)
        self.snowflakeImg = loadCGImage(at: snowPath)
        self.cocoaImg = loadCGImage(at: cocoaPath)
        self.starImg = loadCGImage(at: starPath)

        if let s = self.spriteSheet {
            self.cellW = CGFloat(s.width) / 8.0
            self.cellH = CGFloat(s.height) / 11.0
        } else {
            self.cellW = 192
            self.cellH = 208
        }

        super.init(frame: frame)
        wantsLayer = true
        layer?.backgroundColor = NSColor.clear.cgColor
        play("idle")
        startBadgeTicker()
        scheduleNextIdleBehavior(delay: 5.5)
    }

    required init?(coder: NSCoder) { fatalError("init(coder:) not supported") }

    override var isOpaque: Bool { false }

    func applyConfig(_ next: PetConfig) {
        let prevReduced = config.reducedMotion
        config = next
        alphaValue = CGFloat(max(0.25, min(1.0, next.opacity)))
        if next.reducedMotion {
            cancelIdleChoreography(restoreOrigin: true)
        }
        if prevReduced != next.reducedMotion {
            let cur = animState.isEmpty ? statusState : animState
            animState = ""
            play(cur)
        }
        needsDisplay = true
    }

    func updateSessionStatus(_ nextState: String) {
        guard config.syncSessionStatus else {
            statusState = "idle"
            if !isDragging && animState != "idle" { play("idle") }
            return
        }
        let valid = ANIMATIONS[nextState] != nil ? nextState : "idle"
        if valid != "idle" {
            lastActiveTime = Date().timeIntervalSinceReferenceDate
            cancelIdleChoreography(restoreOrigin: true)
        }
        if valid == "failed" || valid == "review" {
            statusState = "idle"
            if !isDragging { play(valid) }
            return
        }
        statusState = valid
        if !isDragging && animState != valid {
            play(valid)
        }
    }

    func play(_ next: String) {
        guard let spec = ANIMATIONS[next] else { return }
        if next == animState && idleMode != .sleepyDoze && idleMode != .lookAround { return }
        frameTimer?.invalidate()
        animState = next
        frameIndex = 0
        currentRow = spec.row
        currentCol = 0
        needsDisplay = true

        if config.reducedMotion {
            if spec.once {
                let totalSec = Double(spec.count * spec.delayMs) / 1000.0
                frameTimer = Timer.scheduledTimer(withTimeInterval: totalSec, repeats: false) { [weak self] _ in
                    Task { @MainActor in self?.play(self?.statusState ?? "idle") }
                }
            }
            return
        }

        let interval = Double(spec.delayMs) / 1000.0
        frameTimer = Timer.scheduledTimer(withTimeInterval: interval, repeats: true) { [weak self] timer in
            Task { @MainActor in
                guard let self = self else { timer.invalidate(); return }
                self.frameIndex += 1
                if self.frameIndex >= spec.count {
                    if spec.once {
                        timer.invalidate()
                        self.play(self.statusState)
                        return
                    }
                    self.frameIndex = 0
                }
                self.currentRow = spec.row
                self.currentCol = self.frameIndex
                self.needsDisplay = true
            }
        }
    }

    // MARK: 6-State Living Idle Machine (No Mouse Eye-Gaze Tracking)

    func cancelIdleChoreography(restoreOrigin: Bool) {
        for t in idleActionTimers { t.invalidate() }
        idleActionTimers.removeAll()
        patrolTimer?.invalidate()
        patrolTimer = nil
        if restoreOrigin, let home = patrolHomeOrigin, let win = self.window {
            win.setFrameOrigin(home)
        }
        patrolHomeOrigin = nil
        idleMode = .breathing
        needsDisplay = true
    }

    private func wakeUpFromIdle() {
        lastActiveTime = Date().timeIntervalSinceReferenceDate
        if idleMode != .breathing {
            cancelIdleChoreography(restoreOrigin: false)
            animState = ""
            play(statusState)
        }
        scheduleNextIdleBehavior(delay: nil)
    }

    private func addIdleTimer(_ delay: TimeInterval, _ block: @escaping @MainActor () -> Void) {
        let t = Timer.scheduledTimer(withTimeInterval: delay, repeats: false) { _ in
            Task { @MainActor in block() }
        }
        idleActionTimers.append(t)
    }

    private func scheduleNextIdleBehavior(delay: TimeInterval?) {
        idleScheduleTimer?.invalidate()
        let wait = delay ?? Double.random(in: 5.8...11.4)
        idleScheduleTimer = Timer.scheduledTimer(withTimeInterval: wait, repeats: false) { [weak self] _ in
            Task { @MainActor in self?.runLivingIdleBehavior() }
        }
    }

    private func runLivingIdleBehavior() {
        guard !isDragging, statusState == "idle", animState == "idle",
              !config.reducedMotion, let win = self.window, win.isVisible else {
            scheduleNextIdleBehavior(delay: 5.0)
            return
        }

        cancelIdleChoreography(restoreOrigin: false)
        idleFxPhase = 0
        let quietSec = Date().timeIntervalSinceReferenceDate - lastActiveTime

        // 6) Sleepy Doze after 35s+ quiet idle
        if quietSec >= 35 {
            idleMode = .sleepyDoze
            frameTimer?.invalidate()
            var eyesClosed = true
            func dozeTick() {
                guard self.idleMode == .sleepyDoze, !self.isDragging, self.statusState == "idle" else { return }
                self.currentRow = 0
                self.currentCol = eyesClosed ? 3 : 0
                self.needsDisplay = true
                let nextDelay = eyesClosed ? 1.05 : 0.52
                eyesClosed.toggle()
                self.addIdleTimer(nextDelay) { dozeTick() }
            }
            dozeTick()
            scheduleNextIdleBehavior(delay: 12.0)
            return
        }

        let choices: [(String, Double)] = [
            ("look_around", 26),
            ("happy_hop", 20),
            ("patrol_step", 20),
            (config.christmasEnabled ? "cozy_cocoa" : "look_around", 22),
            ("breathing", 12),
        ].filter { $0.0 != lastIdlePick || $0.0 == "breathing" }

        let total = choices.reduce(0.0) { $0 + $1.1 }
        var roll = Double.random(in: 0..<total)
        var pick = "breathing"
        for (name, weight) in choices {
            roll -= weight
            if roll <= 0 { pick = name; break }
        }
        lastIdlePick = pick

        switch pick {
        case "look_around":
            idleMode = .lookAround
            frameTimer?.invalidate()
            let firstLeft = Bool.random()
            currentRow = firstLeft ? 10 : 9
            currentCol = 4
            needsDisplay = true
            addIdleTimer(0.58) { [weak self] in
                guard let self = self, self.idleMode == .lookAround else { return }
                self.currentRow = 8
                self.currentCol = firstLeft ? 1 : 2
                self.needsDisplay = true
            }
            addIdleTimer(1.22) { [weak self] in
                guard let self = self, self.idleMode == .lookAround else { return }
                self.currentRow = firstLeft ? 9 : 10
                self.currentCol = 4
                self.needsDisplay = true
            }
            addIdleTimer(1.88) { [weak self] in
                guard let self = self, self.idleMode == .lookAround else { return }
                self.idleMode = .breathing
                self.animState = ""
                self.play(self.statusState)
                self.scheduleNextIdleBehavior(delay: nil)
            }

        case "happy_hop":
            idleMode = .happyHop
            play("jump")
            addIdleTimer(0.82) { [weak self] in
                guard let self = self else { return }
                self.idleMode = .breathing
                self.needsDisplay = true
                self.scheduleNextIdleBehavior(delay: nil)
            }

        case "cozy_cocoa":
            idleMode = .cozyCocoa
            needsDisplay = true
            addIdleTimer(4.2) { [weak self] in
                guard let self = self else { return }
                self.idleMode = .breathing
                self.needsDisplay = true
                self.scheduleNextIdleBehavior(delay: nil)
            }

        case "patrol_step":
            let wf = win.frame
            let screen = NSScreen.screens.first(where: { $0.frame.contains(NSPoint(x: wf.midX, y: wf.midY)) }) ?? NSScreen.main
            guard let vf = screen?.visibleFrame else {
                scheduleNextIdleBehavior(delay: nil)
                return
            }
            let stepDist = CGFloat.random(in: 24...36)
            var dir: CGFloat = Bool.random() ? -1 : 1
            if wf.origin.x + dir * stepDist < vf.minX + 10 || wf.origin.x + dir * stepDist > vf.maxX - wf.width - 10 {
                dir = -dir
            }
            let home = wf.origin
            let targetX = max(vf.minX + 8, min(vf.maxX - wf.width - 8, home.x + dir * stepDist))
            guard abs(targetX - home.x) >= 10 else {
                scheduleNextIdleBehavior(delay: nil)
                return
            }

            idleMode = .patrolStep
            patrolHomeOrigin = home

            func glide(from fromX: CGFloat, to toX: CGFloat, dur: Double, done: @escaping @MainActor () -> Void) {
                let start = Date().timeIntervalSinceReferenceDate
                self.play(toX > fromX ? "right" : "left")
                self.patrolTimer?.invalidate()
                self.patrolTimer = Timer.scheduledTimer(withTimeInterval: 1.0 / 60.0, repeats: true) { [weak self] t in
                    Task { @MainActor in
                        guard let self = self, self.idleMode == .patrolStep, !self.isDragging, let w = self.window else {
                            t.invalidate()
                            return
                        }
                        let p = min(1.0, (Date().timeIntervalSinceReferenceDate - start) / dur)
                        let eased = p < 0.5 ? 2 * p * p : 1 - pow(-2 * p + 2, 2) / 2
                        w.setFrameOrigin(NSPoint(x: fromX + (toX - fromX) * CGFloat(eased), y: home.y))
                        if p >= 1.0 {
                            t.invalidate()
                            self.patrolTimer = nil
                            done()
                        }
                    }
                }
            }

            glide(from: home.x, to: targetX, dur: 0.78) { [weak self] in
                guard let self = self, self.idleMode == .patrolStep else { return }
                self.play("wave")
                self.addIdleTimer(0.68) { [weak self] in
                    guard let self = self, self.idleMode == .patrolStep else { return }
                    glide(from: targetX, to: home.x, dur: 0.78) { [weak self] in
                        guard let self = self else { return }
                        self.patrolHomeOrigin = nil
                        self.idleMode = .breathing
                        self.play(self.statusState)
                        self.scheduleNextIdleBehavior(delay: nil)
                    }
                }
            }

        default:
            idleMode = .breathing
            scheduleNextIdleBehavior(delay: nil)
        }
    }

    private func startBadgeTicker() {
        badgeTimer = Timer.scheduledTimer(withTimeInterval: 1.0 / 24.0, repeats: true) { [weak self] _ in
            Task { @MainActor in
                guard let self = self else { return }
                let needTick = (self.config.christmasEnabled || self.idleMode == .cozyCocoa || self.idleMode == .sleepyDoze || self.idleMode == .happyHop)
                    && !self.config.reducedMotion && (self.window?.isVisible ?? false)
                guard needTick else { return }
                self.badgePhase += 0.14
                self.idleFxPhase += 0.08
                self.needsDisplay = true
            }
        }
    }

    override func draw(_ dirtyRect: NSRect) {
        NSColor.clear.setFill()
        dirtyRect.fill()

        let useFestive = config.christmasEnabled && config.festivalSkin
        let activeSheet = (useFestive ? christmasSheet : nil) ?? spriteSheet
        guard let ctx = NSGraphicsContext.current?.cgContext,
              let sheet = activeSheet else { return }

        if useFestive {
            ctx.saveGState()
            ctx.setFillColor(CGColor(red: 0.85, green: 0.95, blue: 1.0, alpha: 0.34))
            ctx.fillEllipse(in: CGRect(x: bounds.width * 0.18, y: 1, width: bounds.width * 0.64, height: 10))
            ctx.restoreGState()
        }

        ctx.interpolationQuality = .high
        let cropRect = CGRect(
            x: CGFloat(currentCol) * cellW,
            y: CGFloat(currentRow) * cellH,
            width: cellW,
            height: cellH
        )
        if let frameImg = sheet.cropping(to: cropRect) {
            ctx.draw(frameImg, in: bounds)
        }

        // Living Idle State Overlays (Cozy Hot Cocoa, Happy Star, Sleepy Zzz)
        let scale = bounds.width / 96.0
        if idleMode == .cozyCocoa, let mug = cocoaImg {
            let mW = 22.0 * scale
            let mH = mW * (CGFloat(mug.height) / max(1.0, CGFloat(mug.width)))
            let bob = sin(badgePhase * 1.4) * 2.5 * scale
            ctx.saveGState()
            ctx.interpolationQuality = .none
            ctx.draw(mug, in: CGRect(x: bounds.width * 0.68, y: bounds.height * 0.24 + bob, width: mW, height: mH))
            // Soft rising pixel steam dots
            let steamProg = (badgePhase * 0.35).truncatingRemainder(dividingBy: 1.0)
            ctx.setFillColor(CGColor(red: 1.0, green: 0.98, blue: 0.94, alpha: (1.0 - steamProg) * 0.85))
            ctx.fillEllipse(in: CGRect(x: bounds.width * 0.75 + sin(badgePhase) * 2 * scale, y: bounds.height * 0.44 + steamProg * 16 * scale, width: 4 * scale, height: 4 * scale))
            ctx.restoreGState()
        } else if idleMode == .happyHop, let star = starImg {
            let sSize = 18.0 * scale
            let prog = min(1.0, idleFxPhase * 0.65)
            ctx.saveGState()
            ctx.setAlpha(sin(prog * CGFloat.pi))
            ctx.interpolationQuality = .none
            ctx.draw(star, in: CGRect(x: bounds.midX - sSize / 2, y: bounds.height * 0.78 + prog * 14 * scale, width: sSize, height: sSize))
            ctx.restoreGState()
        } else if idleMode == .sleepyDoze {
            let prog = (badgePhase * 0.22).truncatingRemainder(dividingBy: 1.0)
            let alpha = sin(prog * CGFloat.pi) * 0.95
            let attrs: [NSAttributedString.Key: Any] = [
                .font: NSFont.boldSystemFont(ofSize: max(10, 12 * scale)),
                .foregroundColor: NSColor(calibratedRed: 0.58, green: 0.78, blue: 1.0, alpha: alpha),
            ]
            let zText = NSAttributedString(string: "Zzz", attributes: attrs)
            zText.draw(at: NSPoint(x: bounds.width * 0.62 + prog * 8 * scale, y: bounds.height * 0.74 + prog * 12 * scale))
        }

        // Swirling pixel snow atmosphere around the Christmas pet
        if useFestive {
            if let flake = snowflakeImg, !config.reducedMotion {
                ctx.interpolationQuality = .none
                let xAnchors: [CGFloat] = [0.08, 0.84, 0.16, 0.78]
                for i in 0..<4 {
                    let t = (badgePhase * 0.26 + CGFloat(i) * 1.57).truncatingRemainder(dividingBy: 6.28)
                    let progress = t / 6.28
                    let fx = bounds.width * xAnchors[i] + sin(t * 2.0 + CGFloat(i)) * 5.0 * scale
                    let fy = bounds.height * (0.94 - progress * 0.76)
                    let alpha = sin(progress * CGFloat.pi) * 0.82
                    let fSize = (i % 2 == 0 ? 11.0 : 8.5) * scale
                    ctx.saveGState()
                    ctx.setAlpha(alpha)
                    ctx.draw(flake, in: CGRect(x: fx, y: fy, width: fSize, height: fSize))
                    ctx.restoreGState()
                }
            }
        }
    }

    // MARK: Mouse Interactions

    override func mouseDown(with event: NSEvent) {
        guard let win = self.window else { return }
        wakeUpFromIdle()
        isDragging = true
        dragMoved = false
        dragStartMouse = NSEvent.mouseLocation
        dragStartOrigin = win.frame.origin
        dragLastX = dragStartMouse.x
    }

    override func mouseDragged(with event: NSEvent) {
        guard isDragging, let win = self.window else { return }
        let cur = NSEvent.mouseLocation
        let dx = cur.x - dragStartMouse.x
        let dy = cur.y - dragStartMouse.y
        if !dragMoved && hypot(dx, dy) < 5 { return }
        dragMoved = true
        if cur.x != dragLastX {
            play(cur.x > dragLastX ? "right" : "left")
            dragLastX = cur.x
        }
        let nextOrigin = NSPoint(x: dragStartOrigin.x + dx, y: dragStartOrigin.y + dy)
        win.setFrameOrigin(nextOrigin)
    }

    override func mouseUp(with event: NSEvent) {
        guard isDragging, let win = self.window else { return }
        isDragging = false
        if dragMoved {
            // Clamp inside the screen containing the window center
            let wf = win.frame
            let screen = NSScreen.screens.first(where: { $0.frame.contains(NSPoint(x: wf.midX, y: wf.midY)) }) ?? NSScreen.main
            if let vf = screen?.visibleFrame {
                let clampedX = max(vf.minX, min(wf.origin.x, vf.maxX - wf.width))
                let clampedY = max(vf.minY, min(wf.origin.y, vf.maxY - wf.height))
                win.setFrameOrigin(NSPoint(x: clampedX, y: clampedY))
            }
            onPositionChanged?(win.frame.origin)
            play(statusState)
        } else {
            if event.clickCount >= 2 {
                play("jump")
            } else {
                play("wave")
            }
        }
    }

    override func rightMouseDown(with event: NSEvent) {
        let menu = NSMenu(title: "小可爱桌宠")

        let santaItem = NSMenuItem(title: "🎅 召唤圣诞小可爱雪橇飞跃", action: #selector(menuSanta), keyEquivalent: "")
        santaItem.target = self
        menu.addItem(santaItem)

        let plowItem = NSMenuItem(title: "🚜 召唤小可爱开铲雪车铲雪", action: #selector(menuPlow), keyEquivalent: "")
        plowItem.target = self
        menu.addItem(plowItem)

        let fightItem = NSMenuItem(title: "❄️ 触发雪景伙伴打雪仗", action: #selector(menuSnowballFight), keyEquivalent: "")
        fightItem.target = self
        menu.addItem(fightItem)

        let snowmanItem = NSMenuItem(title: "⛄ 召唤伙伴滚雪球堆雪人", action: #selector(menuBuildSnowman), keyEquivalent: "")
        snowmanItem.target = self
        menu.addItem(snowmanItem)

        let shakeItem = NSMenuItem(title: "💨 一键抖落全部积雪", action: #selector(menuShakeSnow), keyEquivalent: "")
        shakeItem.target = self
        menu.addItem(shakeItem)

        menu.addItem(.separator())

        let returnItem = NSMenuItem(title: "🪟 回到 DSH 窗口内", action: #selector(menuReturnToWindow), keyEquivalent: "")
        returnItem.target = self
        menu.addItem(returnItem)

        let resetItem = NSMenuItem(title: "📍 重置到桌面右下角", action: #selector(menuResetPosition), keyEquivalent: "")
        resetItem.target = self
        menu.addItem(resetItem)

        let hideItem = NSMenuItem(title: "🙈 暂时隐藏桌宠", action: #selector(menuHidePet), keyEquivalent: "")
        hideItem.target = self
        menu.addItem(hideItem)

        NSMenu.popUpContextMenu(menu, with: event, for: self)
    }

    @objc private func menuSanta() { onAction?("santa_flyover") }
    @objc private func menuPlow() { onAction?("trigger_plow") }
    @objc private func menuSnowballFight() { onAction?("trigger_snowball_fight") }
    @objc private func menuBuildSnowman() { onAction?("trigger_build_snowman") }
    @objc private func menuShakeSnow() { onAction?("shake_snow") }
    @objc private func menuReturnToWindow() { onAction?("return_to_window") }
    @objc private func menuResetPosition() { onAction?("reset_position") }
    @objc private func menuHidePet() { onAction?("hide_pet") }
}

// MARK: - Full-Screen Transparent Santa Sleigh Flyover

private struct FlyParticle {
    enum Kind { case star, snow, gift(Int) }
    var kind: Kind
    var x: CGFloat
    var y: CGFloat
    var vx: CGFloat
    var vy: CGFloat
    var size: CGFloat
    var rotation: CGFloat
    var vr: CGFloat
    var life: CGFloat
    var maxLife: CGFloat
}

@MainActor
final class SantaOverlayView: NSView {
    private let sleighImg: CGImage?
    private let starImg: CGImage?
    private let snowImg: CGImage?
    private let giftImgs: [CGImage]

    private var timer: Timer?
    private var elapsed: CGFloat = 0
    private var duration: CGFloat = 7.4
    private var ltr: Bool = true
    private var active: Bool = false
    private var particles: [FlyParticle] = []
    private var nextGiftTime: CGFloat = 1.0
    private var tickCount: Int = 0
    var onFinished: (() -> Void)?

    init(assetsDir: String, frame: NSRect) {
        let base = (assetsDir as NSString).appendingPathComponent("christmas")
        self.sleighImg = loadCGImage(at: (base as NSString).appendingPathComponent("v21/xiaokeai/xiaokeai_santa_sleigh.png"))
            ?? loadCGImage(at: (base as NSString).appendingPathComponent("02_vehicles_and_santa/santa_reindeer_sleigh.png"))
        self.starImg = loadCGImage(at: (base as NSString).appendingPathComponent("05_decorations_and_particles/golden_star.png"))
        self.snowImg = loadCGImage(at: (base as NSString).appendingPathComponent("05_decorations_and_particles/pixel_snowflake.png"))
        let gPaths = [
            "05_decorations_and_particles/gift_box_red.png",
            "05_decorations_and_particles/gift_box_green.png",
            "05_decorations_and_particles/gift_box_gold.png"
        ]
        self.giftImgs = gPaths.compactMap { loadCGImage(at: (base as NSString).appendingPathComponent($0)) }
        super.init(frame: frame)
        wantsLayer = true
        layer?.backgroundColor = NSColor.clear.cgColor
    }

    required init?(coder: NSCoder) { fatalError("init(coder:) not supported") }
    override var isOpaque: Bool { false }

    func startFlyover(direction: String?) {
        timer?.invalidate()
        elapsed = 0
        duration = 7.2
        if direction == "rtl" { ltr = false }
        else if direction == "ltr" { ltr = true }
        else { ltr = Bool.random() }
        particles.removeAll()
        nextGiftTime = 0.9
        tickCount = 0
        active = true

        // Seed gentle ambient snowfall across screen
        for _ in 0..<28 {
            particles.append(FlyParticle(
                kind: .snow,
                x: CGFloat.random(in: 0...bounds.width),
                y: CGFloat.random(in: bounds.height * 0.45...bounds.height * 1.05),
                vx: CGFloat.random(in: -24...24),
                vy: CGFloat.random(in: -115 ... -55),
                size: CGFloat.random(in: 14...26),
                rotation: CGFloat.random(in: 0...6.28),
                vr: CGFloat.random(in: -1.6...1.6),
                life: 0,
                maxLife: CGFloat.random(in: 4.5...7.5)
            ))
        }

        let dt: CGFloat = 1.0 / 60.0
        timer = Timer.scheduledTimer(withTimeInterval: Double(dt), repeats: true) { [weak self] _ in
            Task { @MainActor in self?.step(dt: dt) }
        }
        needsDisplay = true
    }

    private func sleighPos(t: CGFloat) -> (x: CGFloat, y: CGFloat, angle: CGFloat) {
        let w = bounds.width
        let h = bounds.height
        let margin: CGFloat = 340
        let x0 = ltr ? -margin : w + margin
        let x1 = ltr ? w + margin : -margin
        let x = x0 + (x1 - x0) * t
        // Graceful arc across the upper-middle sky
        let baseH = h * 0.66
        let arc = sin(t * CGFloat.pi) * (h * 0.14)
        let bob = sin(t * CGFloat.pi * 5.0) * 18.0
        let y = baseH + arc + bob

        // Approximate derivative for slight pitch angle
        let eps: CGFloat = 0.005
        let t2 = min(1.0, t + eps)
        let x2 = x0 + (x1 - x0) * t2
        let y2 = baseH + sin(t2 * CGFloat.pi) * (h * 0.14) + sin(t2 * CGFloat.pi * 5.0) * 18.0
        let rawAngle = atan2(y2 - y, abs(x2 - x))
        let pitch = max(-0.18, min(0.18, rawAngle * 0.65))
        return (x, y, ltr ? pitch : -pitch)
    }

    private func step(dt: CGFloat) {
        elapsed += dt
        tickCount += 1
        let t = elapsed / duration

        if t <= 1.0 {
            let pos = sleighPos(t: t)
            let tailX = pos.x + (ltr ? -95 : 95)
            let tailY = pos.y - 8

            // Golden star trail
            if tickCount % 2 == 0 {
                particles.append(FlyParticle(
                    kind: .star,
                    x: tailX + CGFloat.random(in: -22...22),
                    y: tailY + CGFloat.random(in: -24...24),
                    vx: (ltr ? -55 : 55) + CGFloat.random(in: -25...25),
                    vy: CGFloat.random(in: -38...12),
                    size: CGFloat.random(in: 14...28),
                    rotation: CGFloat.random(in: 0...6.28),
                    vr: CGFloat.random(in: -4...4),
                    life: 0,
                    maxLife: CGFloat.random(in: 0.75...1.45)
                ))
            }

            // Extra snowflakes from sky
            if tickCount % 5 == 0 {
                particles.append(FlyParticle(
                    kind: .snow,
                    x: CGFloat.random(in: 0...bounds.width),
                    y: bounds.height + 20,
                    vx: (ltr ? 28 : -28) + CGFloat.random(in: -25...25),
                    vy: CGFloat.random(in: -135 ... -70),
                    size: CGFloat.random(in: 14...26),
                    rotation: 0,
                    vr: CGFloat.random(in: -2...2),
                    life: 0,
                    maxLife: CGFloat.random(in: 4.0...6.5)
                ))
            }

            // Drop gift boxes along the middle of the screen
            if elapsed >= nextGiftTime && t > 0.12 && t < 0.86 && !giftImgs.isEmpty {
                nextGiftTime += CGFloat.random(in: 0.65...1.05)
                let giftIdx = Int.random(in: 0..<giftImgs.count)
                particles.append(FlyParticle(
                    kind: .gift(giftIdx),
                    x: pos.x + (ltr ? -40 : 40),
                    y: pos.y - 26,
                    vx: (ltr ? 35 : -35) + CGFloat.random(in: -20...20),
                    vy: CGFloat.random(in: -120 ... -85),
                    size: CGFloat.random(in: 34...44),
                    rotation: CGFloat.random(in: -0.35...0.35),
                    vr: CGFloat.random(in: -1.4...1.4),
                    life: 0,
                    maxLife: CGFloat.random(in: 3.4...4.6)
                ))
            }
        }

        // Update particles
        var nextList: [FlyParticle] = []
        nextList.reserveCapacity(particles.count)
        for var p in particles {
            p.life += dt
            if p.life >= p.maxLife || p.y < -80 { continue }
            switch p.kind {
            case .gift:
                p.vx *= 0.992
                p.vy = max(-210, p.vy - 45 * dt) // gentle gravity with air resistance
                p.x += p.vx * dt + sin(p.life * 3.5) * 18 * dt
                p.y += p.vy * dt
                p.rotation += p.vr * dt
            case .star:
                p.x += p.vx * dt
                p.y += p.vy * dt
                p.rotation += p.vr * dt
            case .snow:
                p.x += (p.vx + sin(p.life * 2.2) * 20) * dt
                p.y += p.vy * dt
                p.rotation += p.vr * dt
            }
            nextList.append(p)
        }
        particles = nextList

        if t > 1.0 && particles.isEmpty {
            timer?.invalidate()
            timer = nil
            active = false
            needsDisplay = true
            onFinished?()
            return
        }
        needsDisplay = true
    }

    override func draw(_ dirtyRect: NSRect) {
        NSColor.clear.setFill()
        dirtyRect.fill()
        guard active, let ctx = NSGraphicsContext.current?.cgContext else { return }

        ctx.interpolationQuality = .none

        // Draw particles
        for p in particles {
            let progress = p.life / p.maxLife
            let fadeIn = min(1.0, p.life * 4.0)
            let fadeOut = progress > 0.72 ? max(0.0, 1.0 - (progress - 0.72) / 0.28) : 1.0
            let alpha = fadeIn * fadeOut

            let img: CGImage?
            switch p.kind {
            case .star: img = starImg
            case .snow: img = snowImg
            case .gift(let i): img = i < giftImgs.count ? giftImgs[i] : nil
            }
            guard let cg = img else { continue }

            let aspect = CGFloat(cg.height) / max(1.0, CGFloat(cg.width))
            let drawW = p.size
            let drawH = p.size * aspect

            ctx.saveGState()
            ctx.setAlpha(alpha)
            ctx.translateBy(x: p.x, y: p.y)
            ctx.rotate(by: p.rotation)
            ctx.draw(cg, in: CGRect(x: -drawW / 2, y: -drawH / 2, width: drawW, height: drawH))
            ctx.restoreGState()
        }

        // Draw Santa Xiaokeai sleigh
        let t = elapsed / duration
        if t <= 1.0, let sleigh = sleighImg {
            let pos = sleighPos(t: t)
            let drawW: CGFloat = min(330, max(230, bounds.width * 0.21))
            let drawH: CGFloat = drawW * (CGFloat(sleigh.height) / CGFloat(sleigh.width))

            ctx.saveGState()
            ctx.interpolationQuality = .high
            ctx.translateBy(x: pos.x, y: pos.y)
            ctx.rotate(by: pos.angle)
            if !ltr {
                ctx.scaleBy(x: -1, y: 1)
            }
            ctx.draw(sleigh, in: CGRect(x: -drawW / 2, y: -drawH / 2, width: drawW, height: drawH))
            ctx.restoreGState()
        }
    }
}

// MARK: - App Controller

@MainActor
final class DesktopPetApp: NSObject, NSApplicationDelegate {
    private let assetsDir: String
    private var config: PetConfig
    private var petWindow: NSWindow!
    private var petView: PetView!
    private var santaWindow: NSWindow!
    private var santaView: SantaOverlayView!

    init(assetsDir: String, initialConfig: PetConfig) {
        self.assetsDir = assetsDir
        self.config = initialConfig
        super.init()
    }

    func applicationDidFinishLaunching(_ notification: Notification) {
        let screenFrame = NSScreen.main?.visibleFrame ?? NSRect(x: 0, y: 0, width: 1440, height: 900)
        let size = petSize(for: config.scale)
        let origin = initialOrigin(in: screenFrame, size: size)

        petWindow = NSWindow(
            contentRect: NSRect(origin: origin, size: size),
            styleMask: [.borderless],
            backing: .buffered,
            defer: false
        )
        petWindow.isOpaque = false
        petWindow.backgroundColor = .clear
        petWindow.hasShadow = false
        petWindow.level = .floating
        petWindow.collectionBehavior = [.canJoinAllSpaces, .fullScreenAuxiliary, .ignoresCycle]
        petWindow.isReleasedWhenClosed = false

        petView = PetView(assetsDir: assetsDir, frame: NSRect(origin: .zero, size: size))
        petView.autoresizingMask = [.width, .height]
        petView.onAction = { [weak self] action in
            emitJSON(["type": "action", "action": action])
            if action == "santa_flyover" {
                self?.triggerSanta(direction: "auto")
            } else if action == "reset_position" {
                self?.resetPosition()
            }
        }
        petView.onPositionChanged = { pt in
            emitJSON(["type": "position", "x": Double(pt.x), "y": Double(pt.y)])
        }
        petWindow.contentView = petView
        petView.applyConfig(config)

        if config.petVisible {
            petWindow.orderFrontRegardless()
        }

        // Prepare Full-Screen Santa Overlay Window (hidden until triggered)
        let fullFrame = NSScreen.main?.frame ?? NSRect(x: 0, y: 0, width: 1440, height: 900)
        santaWindow = NSWindow(
            contentRect: fullFrame,
            styleMask: [.borderless],
            backing: .buffered,
            defer: false
        )
        santaWindow.isOpaque = false
        santaWindow.backgroundColor = .clear
        santaWindow.hasShadow = false
        santaWindow.ignoresMouseEvents = true
        santaWindow.level = .statusBar
        santaWindow.collectionBehavior = [.canJoinAllSpaces, .fullScreenAuxiliary, .stationary, .ignoresCycle]
        santaWindow.isReleasedWhenClosed = false

        santaView = SantaOverlayView(assetsDir: assetsDir, frame: NSRect(origin: .zero, size: fullFrame.size))
        santaView.autoresizingMask = [.width, .height]
        santaView.onFinished = { [weak self] in
            self?.santaWindow.orderOut(nil)
            emitJSON(["type": "santa_finished"])
        }
        santaWindow.contentView = santaView

        startStdinReader()
        emitJSON(["type": "ready", "pid": ProcessInfo.processInfo.processIdentifier])
    }

    private func petSize(for scale: Double) -> NSSize {
        let clamped = max(0.6, min(1.6, scale))
        return NSSize(width: round(96.0 * clamped), height: round(104.0 * clamped))
    }

    private func initialOrigin(in vf: NSRect, size: NSSize) -> NSPoint {
        if let x = config.x, let y = config.y {
            let cx = max(vf.minX, min(CGFloat(x), vf.maxX - size.width))
            let cy = max(vf.minY, min(CGFloat(y), vf.maxY - size.height))
            return NSPoint(x: cx, y: cy)
        }
        return NSPoint(x: vf.maxX - size.width - 28, y: vf.minY + 24)
    }

    private func resetPosition() {
        let vf = NSScreen.main?.visibleFrame ?? NSRect(x: 0, y: 0, width: 1440, height: 900)
        let size = petWindow.frame.size
        let pt = NSPoint(x: vf.maxX - size.width - 28, y: vf.minY + 24)
        petWindow.setFrameOrigin(pt)
        config.x = Double(pt.x)
        config.y = Double(pt.y)
        emitJSON(["type": "position", "x": Double(pt.x), "y": Double(pt.y)])
    }

    private func triggerSanta(direction: String?) {
        let fullFrame = NSScreen.main?.frame ?? NSRect(x: 0, y: 0, width: 1440, height: 900)
        santaWindow.setFrame(fullFrame, display: false)
        santaView.frame = NSRect(origin: .zero, size: fullFrame.size)
        santaWindow.orderFrontRegardless()
        santaView.startFlyover(direction: direction)
    }

    private func handleCommand(_ cmd: IncomingCommand) {
        switch cmd.type {
        case "config":
            let prevScale = config.scale
            if let v = cmd.petVisible { config.petVisible = v }
            if let v = cmd.scale { config.scale = v }
            if let v = cmd.opacity { config.opacity = v }
            if let v = cmd.syncSessionStatus { config.syncSessionStatus = v }
            if let v = cmd.christmasEnabled { config.christmasEnabled = v }
            if let v = cmd.festivalSkin { config.festivalSkin = v }
            if let v = cmd.reducedMotion { config.reducedMotion = v }
            if let x = cmd.x, let y = cmd.y {
                config.x = x; config.y = y
            }

            if abs(prevScale - config.scale) > 0.001 {
                let newSize = petSize(for: config.scale)
                var frame = petWindow.frame
                frame.size = newSize
                petWindow.setFrame(frame, display: true)
            }
            petView.applyConfig(config)
            if config.petVisible {
                petWindow.orderFrontRegardless()
            } else {
                petWindow.orderOut(nil)
            }

        case "status":
            if let st = cmd.state {
                petView.updateSessionStatus(st)
            }

        case "santa_flyover":
            triggerSanta(direction: cmd.direction)

        case "reset_position":
            resetPosition()

        case "ping":
            emitJSON(["type": "pong"])

        case "quit":
            NSApp.terminate(nil)

        default:
            break
        }
    }

    private func startStdinReader() {
        let appRef = self
        DispatchQueue.global(qos: .userInitiated).async {
            let decoder = JSONDecoder()
            while let line = readLine(strippingNewline: true) {
                let trimmed = line.trimmingCharacters(in: .whitespacesAndNewlines)
                if trimmed.isEmpty { continue }
                guard let data = trimmed.data(using: .utf8),
                      let cmd = try? decoder.decode(IncomingCommand.self, from: data) else { continue }
                DispatchQueue.main.async {
                    appRef.handleCommand(cmd)
                }
            }
            // Parent closed stdin -> exit cleanly with zero orphan processes
            DispatchQueue.main.async {
                NSApp.terminate(nil)
            }
        }
    }
}

// MARK: - Entrypoint

var assetsDir = ""
var initialConfig = PetConfig()

let args = CommandLine.arguments
var i = 1
while i < args.count {
    if args[i] == "--assets" && i + 1 < args.count {
        assetsDir = args[i + 1]
        i += 2
    } else if args[i] == "--config" && i + 1 < args.count {
        if let raw = Data(base64Encoded: args[i + 1]),
           let parsed = try? JSONDecoder().decode(PetConfig.self, from: raw) {
            initialConfig = parsed
        }
        i += 2
    } else {
        i += 1
    }
}

MainActor.assumeIsolated {
    let app = NSApplication.shared
    app.setActivationPolicy(.accessory)
    let delegate = DesktopPetApp(assetsDir: assetsDir, initialConfig: initialConfig)
    app.delegate = delegate
    app.run()
}
