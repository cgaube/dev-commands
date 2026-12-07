import type { ReactNode } from 'react'
import { FitScroll } from './FitScroll'
import { HintBar, type HintItem } from './Kbd'
import { color, INFO_ICON, type Color } from './theme'

// How serious a question is. It sets the color and the icon of the modal.
// - info: a question without risk, for example the name of a new branch.
// - warning: a change that the user can undo, for example abort a rebase.
// - error: a change that can lose work, for example delete a branch.
export type Severity = 'info' | 'warning' | 'error'

const STYLE: Record<Severity, { icon: string; fg: () => Color }> = {
  info: { icon: 'ℹ', fg: () => color.accent },
  warning: { icon: '⚠', fg: () => color.yellow },
  error: { icon: '✗', fg: () => color.red },
}

// The widest that a modal can be, in cells.
const MAX_WIDTH = 80

// The lowest that a modal can be: the borders, one line of the body, and the
// keys.
const MIN_HEIGHT = 6

// The width of a modal in a terminal of this width.
export function modalWidth(width: number, maxWidth = MAX_WIDTH): number {
  return Math.min(maxWidth, width - 4)
}

// One thing that the question is about, for example a branch to delete.
export type ModalRow = {
  icon: string
  iconFg?: Color
  name: string
  // What the thing is, dim on the right, for example "worktree".
  kind: string
  // A dim line below the name, for example the folder of a worktree.
  detail?: string
}

// The text of a question: one string, or lists that are easy to scan.
export type ModalText =
  | string
  | {
      // One line above the lists.
      intro?: string
      rows?: ModalRow[]
      bullets?: string[]
      // Dim text below the lists, for example how to undo.
      note?: string
    }

function Rows({ rows }: { rows: ModalRow[] }) {
  return (
    <box flexDirection="column">
      {rows.map((row) => (
        <box key={`${row.kind}:${row.name}`} flexDirection="column">
          <box flexDirection="row" gap={2}>
            <text flexGrow={1} flexShrink={1} wrapMode="none" truncate>
              <span fg={row.iconFg ?? color.accent}>{row.icon}</span>
              <span fg={color.text}> {row.name}</span>
            </text>
            <text flexShrink={0} fg={color.dim}>
              {row.kind}
            </text>
          </box>
          {row.detail ? (
            <box paddingLeft={2}>
              <text fg={color.dim} wrapMode="none" truncate>
                {row.detail}
              </text>
            </box>
          ) : null}
        </box>
      ))}
    </box>
  )
}

// The text of a question. A long bullet wraps below its own text, not below
// its mark.
export function ModalBody({ text }: { text: ModalText }) {
  if (typeof text === 'string') {
    return (
      <text fg={color.text} wrapMode="word">
        {text}
      </text>
    )
  }
  const { intro, rows, bullets, note } = text
  return (
    <box flexDirection="column" gap={1}>
      {intro ? (
        <text fg={color.text} wrapMode="word">
          {intro}
        </text>
      ) : null}
      {rows?.length ? <Rows rows={rows} /> : null}
      {bullets?.length ? (
        <box flexDirection="column">
          {bullets.map((bullet) => (
            <box key={bullet} flexDirection="row">
              <text fg={color.accent} width={2} flexShrink={0}>
                •
              </text>
              <text fg={color.text} wrapMode="word" flexGrow={1} flexShrink={1}>
                {bullet}
              </text>
            </box>
          ))}
        </box>
      ) : null}
      {note ? (
        <box flexDirection="row">
          <text fg={color.dim} width={2} flexShrink={0}>
            {INFO_ICON}
          </text>
          <text fg={color.dim} wrapMode="word" flexGrow={1} flexShrink={1}>
            {note}
          </text>
        </box>
      ) : null}
    </box>
  )
}

// A box in the middle of the screen, above the panes. The App dims the panes
// while a modal is open, and sends all the keys to the modal.
export function Modal({
  severity,
  title,
  width,
  height,
  hints,
  onPress,
  children,
  maxWidth = MAX_WIDTH,
  top,
}: {
  severity: Severity
  title: string
  // The size of the terminal.
  width: number
  height: number
  hints: HintItem[]
  onPress: (key: string) => void
  children: ReactNode
  // For a modal with much text, for example the preview of a PR.
  maxWidth?: number
  // The first row of the modal. By default, a third of the way down.
  top?: number
}) {
  const style = STYLE[severity]
  const boxWidth = modalWidth(width, maxWidth)
  const first = top ?? Math.max(0, Math.floor(height / 3))
  return (
    <box
      position="absolute"
      left={Math.max(0, Math.floor((width - boxWidth) / 2))}
      top={first}
      width={boxWidth}
      // Stay inside the screen. The body scrolls, and the keys stay below it.
      maxHeight={Math.max(MIN_HEIGHT, height - first - 1)}
      zIndex={10}
      flexDirection="column"
      border
      borderStyle="rounded"
      borderColor={style.fg()}
      title={` ${style.icon} ${title} `}
      titleColor={style.fg()}
      backgroundColor={color.background}
      paddingLeft={2}
      paddingRight={2}
      paddingTop={1}
    >
      <FitScroll>{children}</FitScroll>
      <box marginTop={1} height={1} flexShrink={0}>
        <HintBar items={hints} onPress={onPress} />
      </box>
    </box>
  )
}
