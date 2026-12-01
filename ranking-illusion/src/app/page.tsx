import { StoryChrome } from "@/components/story/chrome";
import { StoryProvider } from "@/components/story/state";
import { Landing } from "@/components/story/landing";
import { Challenge } from "@/components/story/challenge";
import { Reveal } from "@/components/story/reveal";
import { Illusion } from "@/components/story/illusion";
import { Lottery } from "@/components/story/lottery";
import { Apps } from "@/components/story/apps";
import { ModelChapter } from "@/components/story/model-chapter";
import { Explorer } from "@/components/story/explorer";
import { Conclusion } from "@/components/story/conclusion";

export default function Home() {
  return (
    <StoryProvider>
      <StoryChrome />
      <main className="flex-1 overflow-x-clip">
        <Landing />
        <Challenge />
        <Reveal />
        <Illusion />
        <Lottery />
        <ModelChapter />
        <Apps />
        <Explorer />
        <Conclusion />
      </main>
    </StoryProvider>
  );
}
