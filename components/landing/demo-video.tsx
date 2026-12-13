export function DemoVideo() {
  return (
    <figure className="flex flex-col gap-3">
      <div className="overflow-hidden rounded-xl border bg-card shadow-sm">
        <div className="flex items-center gap-2 border-b px-4 py-2.5">
          <span aria-hidden className="size-2.5 rounded-full bg-border" />
          <span aria-hidden className="size-2.5 rounded-full bg-border" />
          <span aria-hidden className="size-2.5 rounded-full bg-border" />
          <span className="ml-2 font-mono text-xs text-muted-foreground">firstday-demo.mp4 · 1:17</span>
        </div>
        <video
          className="aspect-[8/5] w-full bg-muted"
          controls
          playsInline
          preload="none"
          poster="/demo-poster.jpg"
          aria-describedby="demo-video-caption"
        >
          <source src="/demo.mp4" type="video/mp4" />
          <a href="/demo.mp4">Download the demo video (MP4)</a>
        </video>
      </div>
      <figcaption id="demo-video-caption" className="text-sm leading-relaxed text-muted-foreground">
        A 77-second walkthrough: guest sign-in, the Eye heatmap drilling into a struggling slice, a Lab A/B test where a designer
        agent&apos;s tweak beats the control course, and the eve HR agent picking who needs coaching this week. Captions are burned
        into the video.
      </figcaption>
    </figure>
  )
}
