# Translating recipes (Slovak ⇄ English)

Every recipe has `sk.md` and `en.md`. The language it was written in is the
original; the other is a translation.

## Rules

- **Translate, do not rewrite.** Same ingredients, same amounts, same number of
  steps, same order. Do not "fix" the recipe, add tips or convert it to a
  different style.
- **Units stay metric** and as written: `g`, `kg`, `dkg` (keep, and add
  "(10 g)" the first time in a recipe: `5 dkg (50 g) butter`), `l`, `dl`, `ml`.
- Spoons: `polievková lyžica / PL` → `tbsp`, `čajová lyžička / ČL` → `tsp`,
  `kávová lyžička / KL` → `small tsp (coffee spoon)`, `štipka` → `pinch`,
  `balíček / bal.` → `packet`. Never add a weight the notebook does not give
  (no "packet (12 g)"): the English is a translation, not a rewrite. If a
  reader needs a size hint, put it in the translator's note, not in the line.
- Decimal comma in Slovak (`1,5`), decimal point in English (`1.5`). Fractions
  stay fractions.
- Keep the leading amount at the start of each ingredient line in both
  languages. The servings scaler multiplies every amount in a line and leaves
  temperatures, percentages, sizes (`3 cm`), times and the size of each item
  after `x` / `×` (`3× 250 g`) alone.
- Translate `uncertain:` notes too, so an English reader knows what to check.

## Slovak ingredients that are easy to get wrong

| Slovak | English |
|---|---|
| hladká múka | plain flour (fine) |
| polohrubá múka | semi-coarse flour (or plain flour) |
| hrubá múka | coarse flour (semolina-like) |
| kryštálový cukor | granulated sugar |
| práškový cukor | icing sugar |
| vanilkový cukor | vanilla sugar |
| droždie | yeast (fresh unless "sušené") |
| kypriaci prášok do pečiva | baking powder |
| sóda bikarbóna | bicarbonate of soda |
| tvaroh | quark (curd cheese) |
| pohár | glass (a drinking glass, about 200 ml; not a US cup) |
| hrsť | handful |
| bryndza | bryndza (sheep's cheese) |
| smotana na šľahanie | whipping cream |
| kyslá smotana | sour cream |
| Hera / Palmarín / Palma | baking margarine / vegetable fat (Hera, Palmarín) |
| masť | lard |
| strúhanka | breadcrumbs |
| škorica | cinnamon |
| perníkové korenie | gingerbread spice |
| nové korenie | allspice |
| rasca | caraway |
| petržlenová vňať | parsley leaves |
| údená šunka | smoked ham |
| oblátky | wafers |
| salko | sweetened condensed milk |
| rum (tuzemák) | rum (Slovak "tuzemák" spirit) |

## Titles

Translate the meaning and keep the Slovak name when it is the dish's real name:
`Bryndzové halušky` → `Bryndzové halušky (potato dumplings with sheep's
cheese)`, `Vianočné trubičky` → `Christmas cream rolls (trubičky)`.

## Marking

Add `translation: machine` to the front matter of the file you translated. A
person removes it after reading it; the site shows a small "machine
translation" note until then.
