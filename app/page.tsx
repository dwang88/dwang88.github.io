import { Portfolio } from "@/components/Portfolio";
import { screenFont } from "./fonts";

export default function Home() {
  return <Portfolio screenFont={screenFont.style.fontFamily} />;
}
