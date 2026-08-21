export type DirtyEvent = { entities: string[]; issueIds?: string[] }
export class EventHub {
  private listeners = new Set<(event: DirtyEvent) => void>()
  publish(event: DirtyEvent) {
    for (const listener of this.listeners) listener(event)
  }
  stream() {
    const encoder = new TextEncoder()
    let listener: ((event: DirtyEvent) => void) | undefined
    return new ReadableStream({
      start: (controller) => {
        listener = (event) =>
          controller.enqueue(
            encoder.encode(
              `event: dirty\\ndata: ${JSON.stringify(event)}\\n\\n`,
            ),
          )
        this.listeners.add(listener)
        controller.enqueue(encoder.encode(': connected\\n\\n'))
      },
      cancel: () => {
        if (listener) this.listeners.delete(listener)
      },
    })
  }
}
