import type { ReactNode } from "react";
import { IconArtists, IconBank, IconCamera, IconClap, IconCritics, IconCrowd, IconFlame, IconHalf, IconLock, IconPoster, IconScissors, IconTicket, IconWord } from "../icons";
import { Portrait } from "../ui/Face";
import { Button, Chance, Sheet } from "../ui/Parts";

const Card = ({ art, children, tone }: { art: ReactNode; children: ReactNode; tone?: string }) => <li className={tone}><span className="howto-art" aria-hidden>{art}</span><p>{children}</p></li>;

export function HowTo({ onClose }: { onClose: () => void }) {
  return (
    <Sheet wide title="How to play" onClose={onClose} foot={<Button tone="main" big wide onClick={onClose}>Got it</Button>}>
      <ul className="howto">
        <Card art={<><span className="m"><IconBank size={34} /></span><span className="a"><IconArtists size={34} /></span></>}>Keep the bank and the artists happy. Lose either one and it's over.</Card>
        <Card art={<><span className="m"><IconCrowd size={34} /></span><span className="a"><IconCritics size={34} /></span></>}>Crowds bring money. Critics win over artists.</Card>
        <Card art={<><Portrait name="Maya Voss" mood={-1} size={46} /><IconLock size={24} /><IconWord size={24} /></>}>People want things. A contract has to be kept. A promise can be broken, but they'll remember.</Card>
        <Card art={<><IconCamera size={32} /><IconClap size={26} /><span className="m"><IconFlame size={26} /></span></>}>Shoot five scenes. Going again costs a take and makes the set tense.</Card>
        <Card art={<><IconHalf size={32} /><IconHalf size={32} /><span className="low"><IconHalf size={32} /></span></>}>Meet halfway twice for free. A third time hurts the film.</Card>
        <Card art={<><span className="bet"><Chance p={0.33} size={34} /></span><IconCrowd size={26} /></>}>Strange ideas are a gamble. The fuller the circle, the better the odds.</Card>
        <Card art={<><IconScissors size={30} /><IconPoster size={30} /><IconTicket size={30} /></>}>Cut it, pick a poster, and choose when it opens.</Card>
      </ul>
    </Sheet>
  );
}
