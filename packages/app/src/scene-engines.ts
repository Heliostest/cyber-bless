import { createSceneRegistry, getEnvironmentProfile, warmSharedEnvironmentAssets, type SceneController } from "@wbr/scene-runtime";
import { builtInScenes } from "@wbr/core/daily-scenes";
import type { createContentClient } from "@wbr/content";
import { sceneStage } from "./scene-placement";

export type WoodfishContext = {
  sceneId?: string;
  content: ReturnType<typeof createContentClient>;
  decodeSound(bytes: ArrayBuffer): Promise<AudioBuffer>;
  onInstruction(text: string): void;
  impact(sound?: AudioBuffer): void;
};
export interface WoodfishController extends SceneController {
  strike(): void;
  /** Resolves once the strike queue is empty and no swing is running. */
  whenIdle(): Promise<void>;
  movePointer(x: number, y: number, immediate?: boolean): void;
  stopFollowing(): void;
  inspect(view: string): void;
}
export const sceneEngines = createSceneRegistry({
  "ukrainian-didukh@1": () => import("./procedural-scene").then(m => m.proceduralEngine("ukrainian-didukh")),
  "sri-lankan-bodhi-puja@1": () => import("./procedural-scene").then(m => m.proceduralEngine("sri-lankan-bodhi-puja")),
  "scottish-first-footing@1": () => import("./procedural-scene").then(m => m.proceduralEngine("scottish-first-footing")),
  "malawi-sansi@1": () => import("./procedural-scene").then(m => m.proceduralEngine("malawi-sansi")),
  "japanese-koinobori@1": () => import("./procedural-scene").then(m => m.proceduralEngine("japanese-koinobori")),
  "russian-matryoshka@1": () => import("./procedural-scene").then(m => m.proceduralEngine("russian-matryoshka")),
  "korean-yutnori@1": () => import("./procedural-scene").then(m => m.proceduralEngine("korean-yutnori")),
  "chinese-diabolo@1": () => import("./procedural-scene").then(m => m.proceduralEngine("chinese-diabolo")),
  "chinese-tangram@1": () => import("./procedural-scene").then(m => m.proceduralEngine("chinese-tangram")),
  "nanakusa-gayu@1": () => import("./procedural-scene").then(m => m.proceduralEngine("nanakusa-gayu")),
  "brat-bride-cloth@1": () => import("./procedural-scene").then(m => m.proceduralEngine("brat-bride-cloth")),
  "korean-sotdae@1": () => import("./procedural-scene").then(m => m.proceduralEngine("korean-sotdae")),
  "japanese-kadomatsu@1": () => import("./procedural-scene").then(m => m.proceduralEngine("japanese-kadomatsu")),
  "pucara-rooftop-bulls@1": () => import("./procedural-scene").then(m => m.proceduralEngine("pucara-rooftop-bulls")),
  "chinese-longevity-lock@1": () => import("./procedural-scene").then(m => m.proceduralEngine("chinese-longevity-lock")),
  "uchide-wishing-mallet@1": () => import("./procedural-scene").then(m => m.proceduralEngine("uchide-wishing-mallet")),
  "mezuzah-doorpost@1": () => import("./procedural-scene").then(m => m.proceduralEngine("mezuzah-doorpost")),
  "alasita-miniature-house@1": () => import("./procedural-scene").then(m => m.proceduralEngine("alasita-miniature-house")),
  "yusheng-lohei@1": () => import("./procedural-scene").then(m => m.proceduralEngine("yusheng-lohei")),
  "kitano-nadeushi@1": () => import("./procedural-scene").then(m => m.proceduralEngine("kitano-nadeushi")),
  "lao-baci-wrist@1": () => import("./procedural-scene").then(m => m.proceduralEngine("lao-baci-wrist")),
  "finnish-virpominen@1": () => import("./procedural-scene").then(m => m.proceduralEngine("finnish-virpominen")),
  "hiiragi-iwashi@1": () => import("./procedural-scene").then(m => m.proceduralEngine("hiiragi-iwashi")),
  "tamagushi-offering@1": () => import("./procedural-scene").then(m => m.proceduralEngine("tamagushi-offering")),
  "tibetan-water-bowls@1": () => import("./procedural-scene").then(m => m.proceduralEngine("tibetan-water-bowls")),
  "kagami-biraki-sake@1": () => import("./procedural-scene").then(m => m.proceduralEngine("kagami-biraki-sake")),
  "tibetan-prayer-flags@1": () => import("./procedural-scene").then(m => m.proceduralEngine("tibetan-prayer-flags")),
  "rosh-hashanah-apple-honey@1": () => import("./procedural-scene").then(m => m.proceduralEngine("rosh-hashanah-apple-honey")),
  "thai-songkran-elders@1": () => import("./procedural-scene").then(m => m.proceduralEngine("thai-songkran-elders")),
  "kameido-usokae@1": () => import("./procedural-scene").then(m => m.proceduralEngine("kameido-usokae")),
  "persian-esfand@1": () => import("./procedural-scene").then(m => m.proceduralEngine("persian-esfand")),
  "mochigase-nagashibina@1": () => import("./procedural-scene").then(m => m.proceduralEngine("mochigase-nagashibina")),
  "greek-vasilopita@1": () => import("./procedural-scene").then(m => m.proceduralEngine("greek-vasilopita")),
  "tibetan-khata-greeting@1": () => import("./procedural-scene").then(m => m.proceduralEngine("tibetan-khata-greeting")),
  "shichigosan-chitose-ame@1": () => import("./procedural-scene").then(m => m.proceduralEngine("shichigosan-chitose-ame")),
  "mongolian-ovoo@1": () => import("./procedural-scene").then(m => m.proceduralEngine("mongolian-ovoo")),
  "fgs-buddha-bathing@1": () => import("./procedural-scene").then(m => m.proceduralEngine("fgs-buddha-bathing")),
  "balinese-canang-sari@1": () => import("./procedural-scene").then(m => m.proceduralEngine("balinese-canang-sari")),
  "bulgarian-survakane@1": () => import("./procedural-scene").then(m => m.proceduralEngine("bulgarian-survakane")),
  "lanna-sand-pagoda@1": () => import("./procedural-scene").then(m => m.proceduralEngine("lanna-sand-pagoda")),
  "chinese-fu-paper@1": () => import("./procedural-scene").then(m => m.proceduralEngine("chinese-fu-paper")),
  "turkish-nazar-bead@1": () => import("./procedural-scene").then(m => m.proceduralEngine("turkish-nazar-bead")),
  "japanese-hamaya@1": () => import("./procedural-scene").then(m => m.proceduralEngine("japanese-hamaya")),
  "vietnamese-five-fruit-tray@1": () => import("./procedural-scene").then(m => m.proceduralEngine("vietnamese-five-fruit-tray")),
  "chinese-ruyi-scepter@1": () => import("./procedural-scene").then(m => m.proceduralEngine("chinese-ruyi-scepter")),
  "japanese-kumade@1": () => import("./procedural-scene").then(m => m.proceduralEngine("japanese-kumade")),
  "neapolitan-cornicello@1": () => import("./procedural-scene").then(m => m.proceduralEngine("neapolitan-cornicello")),
  "spanish-twelve-grapes@1": () => import("./procedural-scene").then(m => m.proceduralEngine("spanish-twelve-grapes")),
  "horseshoe-doorway-luck@1": () => import("./procedural-scene").then(m => m.proceduralEngine("horseshoe-doorway-luck")),
  "setsubun-mamemaki@1": () => import("./procedural-scene").then(m => m.proceduralEngine("setsubun-mamemaki")),
  "sternsinger-house-blessing@1": () => import("./procedural-scene").then(m => m.proceduralEngine("sternsinger-house-blessing")),
  "lam-tsuen-wishing-tree@1": () => import("./procedural-scene").then(m => m.proceduralEngine("lam-tsuen-wishing-tree")),
  "kagami-mochi-offering@1": () => import("./procedural-scene").then(m => m.proceduralEngine("kagami-mochi-offering")),
  "romanian-martisor@1": () => import("./procedural-scene").then(m => m.proceduralEngine("romanian-martisor")),
  "sumiyoshi-godairiki@1": () => import("./procedural-scene").then(m => m.proceduralEngine("sumiyoshi-godairiki")),
  "polish-oplatek-sharing@1": () => import("./procedural-scene").then(m => m.proceduralEngine("polish-oplatek-sharing")),
  "greek-new-year-pomegranate@1": () => import("./procedural-scene").then(m => m.proceduralEngine("greek-new-year-pomegranate")),
  "hindu-coconut-offering@1": () => import("./procedural-scene").then(m => m.proceduralEngine("hindu-coconut-offering")),
  "bonfim-ribbon@1": () => import("./procedural-scene").then(m => m.proceduralEngine("bonfim-ribbon")),
  "chinowa-kuguri@1": () => import("./procedural-scene").then(m => m.proceduralEngine("chinowa-kuguri")),
  "zeniarai-coin-washing@1": () => import("./procedural-scene").then(m => m.proceduralEngine("zeniarai-coin-washing")),
  "udo-undama@1": () => import("./procedural-scene").then(m => m.proceduralEngine("udo-undama")),
  "japanese-daruma-otoshi@1": () => import("./procedural-scene").then(m => m.proceduralEngine("japanese-daruma-otoshi")),
  "paper-pinwheel@1": () => import("./procedural-scene").then(m => m.proceduralEngine("paper-pinwheel")),
  "chinese-steelyard@1": () => import("./procedural-scene").then(m => m.proceduralEngine("chinese-steelyard")),
  "garden-croquet@1": () => import("./procedural-scene").then(m => m.proceduralEngine("garden-croquet")),
  "welsh-drop-spindle@1": () => import("./procedural-scene").then(m => m.proceduralEngine("welsh-drop-spindle")),
  "scottish-plunge-churn@1": () => import("./procedural-scene").then(m => m.proceduralEngine("scottish-plunge-churn")),
  "irish-bodhran@1": () => import("./procedural-scene").then(m => m.proceduralEngine("irish-bodhran")),
  "french-coffee-mill@1": () => import("./procedural-scene").then(m => m.proceduralEngine("french-coffee-mill")),
  "japanese-wagasa@1": () => import("./procedural-scene").then(m => m.proceduralEngine("japanese-wagasa")),
  "spanish-castanets@1": () => import("./procedural-scene").then(m => m.proceduralEngine("spanish-castanets")),
  "japanese-shishi-odoshi@1": () => import("./procedural-scene").then(m => m.proceduralEngine("japanese-shishi-odoshi")),
  "german-jumping-jack@1": () => import("./procedural-scene").then(m => m.proceduralEngine("german-jumping-jack")),
  "finnish-kantele@1": () => import("./procedural-scene").then(m => m.proceduralEngine("finnish-kantele")),
  "estonian-village-swing@1": () => import("./procedural-scene").then(m => m.proceduralEngine("estonian-village-swing")),
  "french-petanque@1": () => import("./procedural-scene").then(m => m.proceduralEngine("french-petanque")),
  "english-hearth-bellows@1": () => import("./procedural-scene").then(m => m.proceduralEngine("english-hearth-bellows")),
  "mexican-metate@1": () => import("./procedural-scene").then(m => m.proceduralEngine("mexican-metate")),
  "czech-wooden-ratchet@1": () => import("./procedural-scene").then(m => m.proceduralEngine("czech-wooden-ratchet")),
  "puerto-rican-guiro@1": () => import("./procedural-scene").then(m => m.proceduralEngine("puerto-rican-guiro")),
  "valencian-folding-fan@1": () => import("./procedural-scene").then(m => m.proceduralEngine("valencian-folding-fan")),
  "mexican-tortilla-press@1": () => import("./procedural-scene").then(m => m.proceduralEngine("mexican-tortilla-press")),
  "ghanaian-oware@1": () => import("./procedural-scene").then(m => m.proceduralEngine("ghanaian-oware")),
  "chinese-rattle-drum@1": () => import("./procedural-scene").then(m => m.proceduralEngine("chinese-rattle-drum")),
  "japanese-kendama@1": () => import("./procedural-scene").then(m => m.proceduralEngine("japanese-kendama")),
  "indian-charkha@1": () => import("./procedural-scene").then(m => m.proceduralEngine("indian-charkha")),
  "german-nutcracker@1": () => import("./procedural-scene").then(m => m.proceduralEngine("german-nutcracker")),
  "mexican-molinillo@1": () => import("./procedural-scene").then(m => m.proceduralEngine("mexican-molinillo")),
  "chinese-suanpan@1": () => import("./procedural-scene").then(m => m.proceduralEngine("chinese-suanpan")),
  "mongolian-felt-ger@1": () => import("./procedural-scene").then(m => m.proceduralEngine("mongolian-felt-ger")),
  "faroese-wool-knit@1": () => import("./procedural-scene").then(m => m.proceduralEngine("faroese-wool-knit")),
  "peruvian-engraved-gourd@1": () => import("./procedural-scene").then(m => m.proceduralEngine("peruvian-engraved-gourd")),
  "venetian-glass-bead@1": () => import("./procedural-scene").then(m => m.proceduralEngine("venetian-glass-bead")),
  "korean-bojagi-wrap@1": () => import("./procedural-scene").then(m => m.proceduralEngine("korean-bojagi-wrap")),
  "vietnamese-bamboo-dragonfly@1": () => import("./procedural-scene").then(m => m.proceduralEngine("vietnamese-bamboo-dragonfly")),
  "turkish-ebru-paper@1": () => import("./procedural-scene").then(m => m.proceduralEngine("turkish-ebru-paper")),
  "indonesian-angklung@1": () => import("./procedural-scene").then(m => m.proceduralEngine("indonesian-angklung")),
  "weifang-paper-kite@1": () => import("./procedural-scene").then(m => m.proceduralEngine("weifang-paper-kite")),
  "chinese-shadow-puppet@1": () => import("./procedural-scene").then(m => m.proceduralEngine("chinese-shadow-puppet")),
  "niue-shell-necklace@1": () => import("./procedural-scene").then(m => m.proceduralEngine("niue-shell-necklace")),
  "fijian-woven-fan@1": () => import("./procedural-scene").then(m => m.proceduralEngine("fijian-woven-fan")),
  "polish-paper-cut@1": () => import("./procedural-scene").then(m => m.proceduralEngine("polish-paper-cut")),
  "uzbek-clay-bowl@1": () => import("./procedural-scene").then(m => m.proceduralEngine("uzbek-clay-bowl")),
  "chinese-woodblock-print@1": () => import("./procedural-scene").then(m => m.proceduralEngine("chinese-woodblock-print")),
  "czech-bead-star@1": () => import("./procedural-scene").then(m => m.proceduralEngine("czech-bead-star")),
  "amazigh-woven-rug@1": () => import("./procedural-scene").then(m => m.proceduralEngine("amazigh-woven-rug")),
  "slovak-wire-bird@1": () => import("./procedural-scene").then(m => m.proceduralEngine("slovak-wire-bird")),
  "hungarian-embroidery-hoop@1": () => import("./procedural-scene").then(m => m.proceduralEngine("hungarian-embroidery-hoop")),
  "andalusian-ceramic-tile@1": () => import("./procedural-scene").then(m => m.proceduralEngine("andalusian-ceramic-tile")),
  "sicilian-painted-cart@1": () => import("./procedural-scene").then(m => m.proceduralEngine("sicilian-painted-cart")),
  "bai-indigo-cloth@1": () => import("./procedural-scene").then(m => m.proceduralEngine("bai-indigo-cloth")),
  "ndebele-painted-house@1": () => import("./procedural-scene").then(m => m.proceduralEngine("ndebele-painted-house")),
  "purepecha-copper-bowl@1": () => import("./procedural-scene").then(m => m.proceduralEngine("purepecha-copper-bowl")),
  "welsh-love-spoon@1": () => import("./procedural-scene").then(m => m.proceduralEngine("welsh-love-spoon")),
  "barcelos-clay-rooster@1": () => import("./procedural-scene").then(m => m.proceduralEngine("barcelos-clay-rooster")),
  "finnish-birch-basket@1": () => import("./procedural-scene").then(m => m.proceduralEngine("finnish-birch-basket")),
  "croatian-licitar-heart@1": () => import("./procedural-scene").then(m => m.proceduralEngine("croatian-licitar-heart")),
  "catalan-festival-giant@1": () => import("./procedural-scene").then(m => m.proceduralEngine("catalan-festival-giant")),
  "sorbian-painted-egg@1": () => import("./procedural-scene").then(m => m.proceduralEngine("sorbian-painted-egg")),
  "basque-sunflower@1": () => import("./procedural-scene").then(m => m.proceduralEngine("basque-sunflower")),
  "breton-banner@1": () => import("./procedural-scene").then(m => m.proceduralEngine("breton-banner")),
  "lithuanian-straw-garden@1": () => import("./procedural-scene").then(m => m.proceduralEngine("lithuanian-straw-garden")),
  "dalarna-wooden-horse@1": () => import("./procedural-scene").then(m => m.proceduralEngine("dalarna-wooden-horse")),
  "aland-votive-ship@1": () => import("./procedural-scene").then(m => m.proceduralEngine("aland-votive-ship")),
  "blang-tea@1": () => import("./procedural-scene").then(m => m.proceduralEngine("blang-tea")),
  "minangkabau-spinning-top@1": () => import("./procedural-scene").then(m => m.proceduralEngine("minangkabau-spinning-top")),
  "chinese-incense@1": () => import("./procedural-scene").then(m => m.proceduralEngine("chinese-incense")),
  "hongsheng-red-string@1": () => import("./procedural-scene").then(m => m.proceduralEngine("hongsheng-red-string")),
  "italian-ex-voto@1": () => import("./procedural-scene").then(m => m.proceduralEngine("italian-ex-voto")),
  "czech-pilgrim-journal@1": () => import("./procedural-scene").then(m => m.proceduralEngine("czech-pilgrim-journal")),
  "omikuji@1": () => import("./procedural-scene").then(m => m.proceduralEngine("omikuji")),
  "polish-blessing-basket@1": () => import("./procedural-scene").then(m => m.proceduralEngine("polish-blessing-basket")),
  "navruz-sumalak@1": () => import("./procedural-scene").then(m => m.proceduralEngine("navruz-sumalak")),
  "floating-lantern-loy-krathong@1": () => import("./procedural-scene").then(m => m.proceduralEngine("floating-lantern-loy-krathong")),
  "omamori-cycle@1": () => import("./procedural-scene").then(m => m.proceduralEngine("omamori-cycle")),
  "shrine-suzu-bell@1": () => import("./procedural-scene").then(m => m.proceduralEngine("shrine-suzu-bell")),
  "st-brigids-cross@1": () => import("./procedural-scene").then(m => m.proceduralEngine("st-brigids-cross")),
  "bokjori@1": () => import("./procedural-scene").then(m => m.proceduralEngine("bokjori")),
  "ema-votive-plaque@1": () => import("./procedural-scene").then(m => m.proceduralEngine("ema-votive-plaque")),
  "clootie-well-rag@1": () => import("./procedural-scene").then(m => m.proceduralEngine("clootie-well-rag")),
  "diya-oil-lamp@1": () => import("./procedural-scene").then(m => m.proceduralEngine("diya-oil-lamp")),
  "votive-candle-catholic@1": () => import("./procedural-scene").then(m => m.proceduralEngine("votive-candle-catholic")),
  "daruma-eye-painting@1": () => import("./procedural-scene").then(m => m.proceduralEngine("daruma-eye-painting")),
  "mizuhiki@1": () => import("./procedural-scene").then(m => m.proceduralEngine("mizuhiki")),
  "milagros@1": () => import("./procedural-scene").then(m => m.proceduralEngine("milagros")),
  "phuang-malai@1": () => import("./procedural-scene").then(m => m.proceduralEngine("phuang-malai")),
  "woodfish@1": () =>
    import("./woodfish-scene").then((module) => module.woodfishEngine),
  "celtic-folk-spring@1": () => import("./procedural-scene").then(m => m.proceduralEngine("celtic-folk-spring")),
  "theravada-water@1": () => import("./procedural-scene").then(m => m.proceduralEngine("theravada-water")),
  "tanzaku-tanabata@1": () => import("./procedural-scene").then(m => m.proceduralEngine("tanzaku-tanabata")),
  "yeondeunghoe@1": () => import("./procedural-scene").then(m => m.proceduralEngine("yeondeunghoe")),
  "furin-wind-chime@1": () => import("./procedural-scene").then(m => m.proceduralEngine("furin-wind-chime")),
  "shinto-torii@1": () => import("./procedural-scene").then(m => m.proceduralEngine("shinto-torii")),
  "tibetan-wheel@1": () => import("./procedural-scene").then(m => m.proceduralEngine("tibetan-wheel")),
  "slavic-wreath@1": () => import("./procedural-scene").then(m => m.proceduralEngine("slavic-wreath")),
  "crane@1": () => import("./procedural-scene").then(m => m.proceduralEngine("crane")),
  "lantern@1": () => import("./procedural-scene").then(m => m.proceduralEngine("lantern")),
});

type KnownEngineId = Parameters<typeof sceneEngines.load>[0];

export function preloadSceneEngine(engine?: string): void {
  if (!engine || typeof WebGL2RenderingContext === "undefined") return;
  void sceneEngines.load(engine as KnownEngineId).catch(() => {});
}

export function preloadSceneById(id?: string): void {
  if (!id) return;
  const entry = builtInScenes.find(scene => scene.id === id);
  if (!entry) return;
  preloadSceneEngine(entry.engine);
  warmSharedEnvironmentAssets({
    sceneId: entry.id,
    night: sceneStage(entry.id) === "night" || Boolean(getEnvironmentProfile(entry.id)?.night),
  });
}
