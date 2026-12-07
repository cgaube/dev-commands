import { useState, type ReactNode } from 'react'

// A body that is as high as its content, and that scrolls when its parent
// has less space. Put the keys of a popup or a panel after it, with
// flexShrink={0}: then they always show.
//
// A scrollbox alone fills all the space that its parent gives. So measure the
// content, and use its height as the highest that the box can be.
export function FitScroll({
  children,
  stickToBottom = false,
}: {
  children: ReactNode
  // Keep the last line in view while the content grows, for example the
  // progress of Claude.
  stickToBottom?: boolean
}) {
  const [height, setHeight] = useState(1)
  return (
    <scrollbox
      flexGrow={1}
      flexShrink={1}
      maxHeight={height}
      scrollY
      stickyScroll={stickToBottom}
      stickyStart={stickToBottom ? 'bottom' : undefined}
    >
      <box
        flexDirection="column"
        flexShrink={0}
        onSizeChange={function () {
          setHeight(this.height)
        }}
      >
        {children}
      </box>
    </scrollbox>
  )
}
