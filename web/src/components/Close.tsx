import { useEffect, useRef } from "react";
import { accessHref } from "../content";

export function Close() {
  const videoRef = useRef<HTMLVideoElement>(null);

  useEffect(() => {
    const video = videoRef.current;
    if (!video) return;
    const reduce = window.matchMedia("(prefers-reduced-motion: reduce)");

    const sync = (playing: boolean) => {
      if (reduce.matches || !playing) {
        video.pause();
        if (reduce.matches) video.currentTime = 0;
        return;
      }
      void video.play().catch(() => undefined);
    };

    sync(true);
    const onChange = () => sync(true);
    reduce.addEventListener("change", onChange);

    const io = new IntersectionObserver(
      ([entry]) => sync(Boolean(entry?.isIntersecting)),
      { threshold: 0.2 },
    );
    io.observe(video);

    return () => {
      reduce.removeEventListener("change", onChange);
      io.disconnect();
    };
  }, []);

  return (
    <section className="close" aria-labelledby="close-title">
      <div className="close-media" aria-hidden="true">
        <img src="/close.jpg" alt="" />
        <video ref={videoRef} poster="/close.jpg" muted playsInline loop preload="metadata">
          <source src="/close.mp4" type="video/mp4" />
        </video>
      </div>
      <div className="close-shade" />
      <div className="close-copy">
        <h2 id="close-title">Leave the digging to us.</h2>
        <p>Spend less time looking for opportunities. More time doing something with them.</p>
        <a className="cta" href={accessHref}>
          Get access <span aria-hidden="true">→</span>
        </a>
      </div>
    </section>
  );
}
