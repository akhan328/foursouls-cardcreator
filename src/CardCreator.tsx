import { useEffect, useMemo, useRef, useState } from "react"
import {
  CARD_TYPES,
  CARD_TYPE_LABELS,
  EVENT_LABELS,
  FLOOR_KEYS,
  FLOOR_LABELS,
  FONT_FACES,
  MONSTER_TYPES,
  REQUIEM_TYPES,
  ROOM_LABELS,
  type CardType,
  type EventKey,
  type FloorKey,
  type RoomKey,
} from "./cardAssets"
import { SCALE, cardLayout, drawCard, type CardState } from "./drawCard"
import "./CardCreator.css"

async function loadUploadedImage(file: File): Promise<HTMLImageElement> {
  const url = URL.createObjectURL(file)
  try {
    return await new Promise((resolve, reject) => {
      const img = new Image()
      img.onload = () => resolve(img)
      img.onerror = () => reject(new Error("Failed to load uploaded image"))
      img.src = url
    })
  } finally {
    URL.revokeObjectURL(url)
  }
}

// Tooltips rely on :hover on desktop, but touch screens have no hover, so
// the icon is also focusable/tappable and toggles the tooltip explicitly.
function InfoTooltip({ className, children }: { className?: string; children: React.ReactNode }) {
  const [open, setOpen] = useState(false)
  return (
    <button
      type="button"
      className="info"
      aria-expanded={open}
      aria-label="Special characters help"
      onClick={() => setOpen((o) => !o)}
      onBlur={() => setOpen(false)}
    >
      ?
      <span className={`info-textbox ${open ? "info-textbox--open" : ""} ${className ?? ""}`}>{children}</span>
    </button>
  )
}

export function CardCreator() {
  const canvasRef = useRef<HTMLCanvasElement>(null)
  const fileInputRef = useRef<HTMLInputElement>(null)

  const [fontsReady, setFontsReady] = useState(false)

  const [type, setType] = useState<CardType>("character")
  const [title, setTitle] = useState("")
  const [scaled, setScaled] = useState(true)
  const [requiem, setRequiem] = useState(false)
  const [floor, setFloor] = useState<FloorKey>("blank")
  const [event, setEvent] = useState<EventKey>("blank")
  const [room, setRoom] = useState<RoomKey>("blank")
  const [health, setHealth] = useState("")
  const [damage, setDamage] = useState("")
  const [mHealth, setMHealth] = useState("")
  const [mDice, setMDice] = useState("")
  const [mDamage, setMDamage] = useState("")
  const [reward, setReward] = useState("")
  const [body, setBody] = useState("")
  const [credits, setCredits] = useState(true)

  const [fileName, setFileName] = useState<string | null>(null)
  const [uploadedImage, setUploadedImage] = useState<HTMLImageElement | null>(null)
  const [uploadError, setUploadError] = useState<string | null>(null)
  const [drawFailed, setDrawFailed] = useState(false)

  useEffect(() => {
    let cancelled = false
    Promise.allSettled(
      FONT_FACES.map(async ({ family, url }) => {
        const face = new FontFace(family, `url(${url})`)
        await face.load()
        document.fonts.add(face)
      }),
    ).then((results) => {
      for (const r of results) if (r.status === "rejected") console.error(r.reason)
      // A missing font falls back to a plain one, which beats a blank card.
      if (!cancelled) setFontsReady(true)
    })
    return () => {
      cancelled = true
    }
  }, [])

  function handleUploadClick() {
    fileInputRef.current?.click()
  }

  async function handleFileChange(e: React.ChangeEvent<HTMLInputElement>) {
    const file = e.target.files?.[0]
    e.target.value = ""
    if (!file) return
    try {
      setUploadedImage(await loadUploadedImage(file))
      setFileName(file.name)
      setUploadError(null)
    } catch (err) {
      console.error(err)
      setUploadError(`Couldn't open "${file.name}". Try a PNG or JPG.`)
    }
  }

  const cardState: CardState = useMemo(
    () => ({
      type,
      title,
      scaled,
      requiem,
      floor,
      event,
      room,
      health,
      damage,
      mHealth,
      mDice,
      mDamage,
      reward,
      body,
      credits,
    }),
    [type, title, scaled, requiem, floor, event, room, health, damage, mHealth, mDice, mDamage, reward, body, credits],
  )

  useEffect(() => {
    if (!fontsReady) return
    const canvas = canvasRef.current
    if (!canvas) return
    const ctx = canvas.getContext("2d")
    if (!ctx) return
    const controller = new AbortController()
    drawCard(ctx, cardState, uploadedImage, controller.signal)
      .then(() => setDrawFailed(false))
      .catch((err) => {
        if (controller.signal.aborted) return
        console.error(err)
        setDrawFailed(true)
      })
    return () => controller.abort()
  }, [fontsReady, uploadedImage, cardState])

  async function handleDownload() {
    const canvas = canvasRef.current
    if (!canvas) return
    const safeName = title.trim().replace(/[\\/:*?"<>|]+/g, "").trim()
    // Safari ignores the `download` attribute on data: URIs (it just tries to
    // navigate to them instead of saving), so a Blob object URL is required
    // for the download to actually work there. canvas.toBlob() would make one
    // directly, but Chrome can sit on it for seconds when the card is over 1 MB.
    const blob = await (await fetch(canvas.toDataURL("image/png"))).blob()
    const url = URL.createObjectURL(blob)
    const link = document.createElement("a")
    link.download = `${safeName || "card"}.png`
    link.href = url
    document.body.append(link)
    link.click()
    link.remove()
    setTimeout(() => URL.revokeObjectURL(url), 1000)
  }

  const isRequiemType = REQUIEM_TYPES.includes(type)
  const isMonster = MONSTER_TYPES.includes(type)
  const isCharacter = type === "character"
  const { width, height } = cardLayout(type)

  return (
    <div className="wrapper">
      <div className={type === "room" ? "preview preview--room" : "preview"}>
        <canvas ref={canvasRef} className="card" width={width * SCALE} height={height * SCALE}>
          Your browser does not support the canvas tag.
        </canvas>
        {drawFailed && (
          <p className="error" role="alert">
            Some card art didn't load. Check your connection, then change any setting to try again.
          </p>
        )}
        <p className="preview-hint">4 Souls Card Creator</p>
      </div>

      <div id="settings">
        <div>
          <div className="field">
            <label htmlFor="type">Card Type: </label>
            <select id="type" value={type} onChange={(e) => setType(e.target.value as CardType)}>
              {CARD_TYPES.map((t) => (
                <option key={t} value={t}>
                  {CARD_TYPE_LABELS[t]}
                </option>
              ))}
            </select>
          </div>
        </div>

        <div>
          <div className="field">
            <label htmlFor="title">Card Name: </label>
            <input
              id="title"
              type="text"
              maxLength={18}
              value={title}
              onChange={(e) => setTitle(e.target.value)}
            />
          </div>
          <div className="field">
            <label htmlFor="file">Image: </label>
            <div className="field-row">
              <button id="file" type="button" onClick={handleUploadClick}>
                Upload File
              </button>
              {fileName && <span className="filename">{fileName}</span>}
            </div>
            {uploadError && (
              <p className="error" role="alert">
                {uploadError}
              </p>
            )}
            <input
              ref={fileInputRef}
              type="file"
              accept="image/*"
              style={{ display: "none" }}
              onChange={handleFileChange}
            />
          </div>
          <div className="field-row">
            <label htmlFor="scaled">Scale to fit? </label>
            <input id="scaled" type="checkbox" checked={scaled} onChange={(e) => setScaled(e.target.checked)} />
          </div>
        </div>

        {isRequiemType && (
          <div>
            <div className="field-row">
              <label htmlFor="requiem">Use Requiem Backdrop? </label>
              <input
                id="requiem"
                type="checkbox"
                checked={requiem}
                onChange={(e) => setRequiem(e.target.checked)}
              />
            </div>
          </div>
        )}

        {type === "event" && (
          <div>
            <div className="field">
              <label htmlFor="event">Event Backdrop: </label>
              <select id="event" value={event} onChange={(e) => setEvent(e.target.value as EventKey)}>
                {Object.entries(EVENT_LABELS).map(([key, label]) => (
                  <option key={key} value={key}>
                    {label}
                  </option>
                ))}
              </select>
            </div>
          </div>
        )}

        {type === "room" && (
          <div>
            <div className="field">
              <label htmlFor="room">Room Type: </label>
              <select id="room" value={room} onChange={(e) => setRoom(e.target.value as RoomKey)}>
                {Object.entries(ROOM_LABELS).map(([key, label]) => (
                  <option key={key} value={key}>
                    {label}
                  </option>
                ))}
              </select>
            </div>
          </div>
        )}

        {isMonster && (
          <div>
            <div className="field">
              <label htmlFor="floor">Floor Type: </label>
              <select id="floor" value={floor} onChange={(e) => setFloor(e.target.value as FloorKey)}>
                {FLOOR_KEYS.map((f) => (
                  <option key={f} value={f}>
                    {FLOOR_LABELS[f]}
                  </option>
                ))}
              </select>
            </div>
            <div className="field">
              <label htmlFor="m-health">Health: </label>
              <input
                id="m-health"
                type="text"
                className="stat"
                maxLength={2}
                value={mHealth}
                onChange={(e) => setMHealth(e.target.value)}
              />
            </div>
            <div className="field">
              <label htmlFor="m-dice">Dice: </label>
              <input
                id="m-dice"
                type="text"
                className="stat"
                maxLength={1}
                value={mDice}
                onChange={(e) => setMDice(e.target.value)}
              />
            </div>
            <div className="field">
              <label htmlFor="m-damage">Damage: </label>
              <input
                id="m-damage"
                type="text"
                className="stat"
                maxLength={2}
                value={mDamage}
                onChange={(e) => setMDamage(e.target.value)}
              />
            </div>
            <div className="text-wrapper">
              <div className="field">
                <label htmlFor="reward">Reward: </label>
                <input
                  id="reward"
                  type="text"
                  maxLength={18}
                  value={reward}
                  onChange={(e) => setReward(e.target.value)}
                />
              </div>
              <InfoTooltip className="souls">
                <span>
                  Special Characters:
                  <br />
                  [s] = +1 Soul.
                  <br />
                  [s2] = +2 Souls.
                  <br />
                  [c] = ¢ symbol.
                </span>
              </InfoTooltip>
            </div>
          </div>
        )}

        {isCharacter && (
          <div>
            <div className="field">
              <label htmlFor="health">Health: </label>
              <input
                id="health"
                type="text"
                className="stat"
                maxLength={2}
                value={health}
                onChange={(e) => setHealth(e.target.value)}
              />
            </div>
            <div className="field">
              <label htmlFor="damage">Strength: </label>
              <input
                id="damage"
                type="text"
                className="stat"
                maxLength={2}
                value={damage}
                onChange={(e) => setDamage(e.target.value)}
              />
            </div>
          </div>
        )}

        <div>
          <div className="text-wrapper">
            <div className="field">
              <label htmlFor="body">Text: </label>
              <textarea id="body" rows={7} cols={24} spellCheck={false} value={body} onChange={(e) => setBody(e.target.value)} />
            </div>
            <InfoTooltip>
              <span>
                Special Characters:
                <br />
                [tap] = Adds the tap icon at the start of the line.
                <br />
                [stap] = The Steven version of the tap icon.
                <br />
                [paid] = Adds the paid icon at the start of the line.
                <br />
                [lvl] = Adds the level icon at the start of the line.
                <br />
                [line] = A grey line across the card.
                <br />
                [bline] = A black line across the card.
                <br />
                [c] = Represents the cent symbol (¢).
                <br />
                g+ = Makes the line grey.
                <br />
                f20 = Set the font size for the line to 20.
              </span>
            </InfoTooltip>
          </div>
          <div className="field-row">
            <label htmlFor="credits">Credit: </label>
            <input id="credits" type="checkbox" checked={credits} onChange={(e) => setCredits(e.target.checked)} />
          </div>
          <button id="download" type="button" onClick={handleDownload}>
            Download as .png
          </button>
        </div>
      </div>
    </div>
  )
}
