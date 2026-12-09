import { useEffect, useRef, useState } from "react";
import { ArrowLeft, ArrowRight, X } from "lucide-react";
import { firebaseReady } from "../firebase";
import { watchStories } from "../services/stories";

export default function HomeStories() {
  const [stories, setStories] = useState([]);
  const [activeIndex, setActiveIndex] = useState(-1);
  const [isHolding, setIsHolding] = useState(false);
  const remainingTime = useRef(5000);

  useEffect(() => {
    remainingTime.current = 5000;
    setIsHolding(false);
  }, [activeIndex]);

  useEffect(() => {
    if (activeIndex < 0 || isHolding || !stories.length) return undefined;
    const startedAt = Date.now();
    const timer = window.setTimeout(() => {
      remainingTime.current = 5000;
      setActiveIndex((index) => (index >= stories.length - 1 ? -1 : index + 1));
    }, remainingTime.current);
    return () => {
      window.clearTimeout(timer);
      remainingTime.current = Math.max(0, remainingTime.current - (Date.now() - startedAt));
    };
  }, [activeIndex, isHolding, stories.length]);

  useEffect(() => {
    if (!firebaseReady) return undefined;
    return watchStories(setStories, (error) => console.error("Could not load stories:", error));
  }, []);

  useEffect(() => {
    if (activeIndex < 0) return undefined;
    const handleKey = (event) => {
      if (event.key === "Escape") setActiveIndex(-1);
      if (event.key === "ArrowRight") setActiveIndex((index) => (index + 1) % stories.length);
      if (event.key === "ArrowLeft") setActiveIndex((index) => (index - 1 + stories.length) % stories.length);
    };
    window.addEventListener("keydown", handleKey);
    return () => window.removeEventListener("keydown", handleKey);
  }, [activeIndex, stories.length]);

  if (!stories.length) return null;
  const activeStory = stories[activeIndex];

  return (
    <>
      <section className="home-stories" aria-labelledby="stories-heading">
        <div className="home-stories-heading"><span /><h2 id="stories-heading">Our Stories</h2><span /></div>
        <div className="home-stories-list">
          {stories.map((story, index) => (
            <button type="button" className="home-story" key={story.id} onClick={() => setActiveIndex(index)} aria-label={`View story: ${story.title}`}>
              <span className="home-story-ring"><img src={story.image} alt="" /></span>
              <span className="home-story-title">{story.title}</span>
            </button>
          ))}
        </div>
      </section>
      {activeStory && (
        <div className="story-viewer" role="dialog" aria-modal="true" aria-label={`${activeStory.title} story`} onClick={() => setActiveIndex(-1)}>
          <button type="button" className="story-viewer-close" aria-label="Close story" onClick={() => setActiveIndex(-1)}><X /></button>
          <div
            className="story-viewer-card"
            onClick={(event) => event.stopPropagation()}
            onPointerDown={() => setIsHolding(true)}
            onPointerUp={() => setIsHolding(false)}
            onPointerCancel={() => setIsHolding(false)}
            onPointerLeave={() => setIsHolding(false)}
          >
            <div className="story-viewer-progress"><span key={activeIndex} style={{ animationPlayState: isHolding ? "paused" : "running" }} /></div>
            <div className="story-viewer-title">{activeStory.title}</div>
            <img src={activeStory.image} alt={activeStory.title} />
            {stories.length > 1 && <>
              <button type="button" className="story-viewer-nav story-viewer-prev" aria-label="Previous story" onClick={() => setActiveIndex((index) => (index - 1 + stories.length) % stories.length)}><ArrowLeft /></button>
              <button type="button" className="story-viewer-nav story-viewer-next" aria-label="Next story" onClick={() => setActiveIndex((index) => (index + 1) % stories.length)}><ArrowRight /></button>
            </>}
          </div>
        </div>
      )}
    </>
  );
}
