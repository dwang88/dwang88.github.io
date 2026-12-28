import { VT323 } from "next/font/google";
import { Computer } from "@/components/vector/Computer";
import { Screen } from "@/components/vector/Screen";
import { VectorPortfolio } from "@/components/vector/VectorPortfolio";
import { initials } from "@/components/vector/screenText";
import { content } from "@/lib/content";

/**
 * Terminal face for the computer's screen. Here it is real text on the page,
 * so it is fetched early and is ready by the time the screen comes on.
 */
const screenFont = VT323({ weight: "400", subsets: ["latin"] });

/**
 * The drawn version of the site: the same page as `/`, with the computer as
 * an SVG that arrives with the HTML instead of a 3D scene that loads after it.
 */
export default function DrawnHome() {
  return (
    <VectorPortfolio>
      <Computer badge={initials(content.name)}>
        <Screen content={content} font={screenFont.style.fontFamily} />
      </Computer>
    </VectorPortfolio>
  );
}
