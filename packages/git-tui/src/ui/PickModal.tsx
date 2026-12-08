import type { HintItem } from './Kbd'
import { Modal } from './Modal'
import { color, type Color } from './theme'

export type PickItem = {
  id: string
  // The kind of the item, for example a branch or a stack.
  icon: string
  iconFg?: Color
  label: string
  // What happens to the item, dim on the right.
  note?: string
  // Dim lines below the label: what happens to this item.
  details?: string[]
  checked: boolean
}

// The rows of the modal around the list: the borders, the padding, the line
// above the list, the position, the gaps and the hints.
const CHROME_ROWS = 9

// A question with a list of checkboxes. The App owns the cursor and the
// checks, and handles the keys.
export function PickModal({
  title,
  intro,
  items,
  cursor,
  width,
  height,
  hints,
  onPress,
  onToggle,
}: {
  title: string
  intro: string
  items: PickItem[]
  cursor: number
  // The size of the terminal.
  width: number
  height: number
  hints: HintItem[]
  onPress: (key: string) => void
  onToggle: (index: number) => void
}) {
  const lines = items.flatMap((item, index) => [
    { item, index, detail: null as string | null },
    ...(item.details ?? []).map((detail) => ({ item, index, detail })),
  ])
  // Scroll so that all the lines of the item of the cursor show.
  const rows = Math.max(3, Math.min(lines.length, height - CHROME_ROWS))
  const end = lines.findLastIndex((line) => line.index === cursor) + 1
  const first = lines.findIndex((line) => line.index === cursor)
  const start = Math.max(0, Math.min(first, end - rows))
  const count = items.filter((item) => item.checked).length

  return (
    <Modal
      severity="warning"
      title={title}
      width={width}
      height={height}
      top={Math.max(0, Math.floor((height - rows - CHROME_ROWS) / 2))}
      hints={hints}
      onPress={onPress}
    >
      <text fg={color.text} wrapMode="word">
        {intro}
      </text>
      <box
        marginTop={1}
        flexDirection="column"
        height={rows}
        flexShrink={0}
        onMouseScroll={(event) => {
          const direction = event.scroll?.direction
          if (direction === 'up' || direction === 'down') onPress(direction)
        }}
      >
        {lines.slice(start, start + rows).map(({ item, index, detail }) => (
          <box
            key={`${item.id} ${detail ?? ''}`}
            height={1}
            flexShrink={0}
            backgroundColor={index === cursor ? color.selected : undefined}
            onMouseDown={() => onToggle(index)}
          >
            {detail === null ? (
              <box flexDirection="row" gap={2} paddingRight={1}>
                <text flexGrow={1} flexShrink={1} wrapMode="none" truncate>
                  <span fg={item.checked ? color.accent : color.dim}>
                    {item.checked ? ' [x] ' : ' [ ] '}
                  </span>
                  <span
                    fg={
                      item.checked ? (item.iconFg ?? color.accent) : color.dim
                    }
                  >
                    {item.icon}
                  </span>
                  <span fg={item.checked ? color.text : color.dim}>
                    {` ${item.label}`}
                  </span>
                </text>
                {item.note ? (
                  <text flexShrink={0} fg={color.dim}>
                    {item.note}
                  </text>
                ) : null}
              </box>
            ) : (
              // Below the label: the checkbox and the icon are 7 cells.
              <text fg={color.dim} wrapMode="none" truncate>
                {`       ${detail}`}
              </text>
            )}
          </box>
        ))}
      </box>
      <text fg={color.dim} marginTop={1}>
        {`${count} of ${items.length} selected`}
        {lines.length > rows ? ' · ↑↓ for more' : ''}
      </text>
    </Modal>
  )
}
