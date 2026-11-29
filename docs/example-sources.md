# Example images: sources and prompts

Every before/after on the site (homepage, tool pages, keyword pages, guides, `/examples`) was remade on 2026-10-02 with `scripts/make-examples.ts` after the image model moved to **GPT Image 2.5** (APIMart `gpt-image-2.5-ext`, version `sunburst`, 1K). Results are the untouched output of the live pipeline: the prompt from `buildPrompt()` in `src/config/apparel.ts`, the same model and settings as `/api/apparel/generate`, then the same post-processing as `/api/apparel/query` (2048 px, standard padding; white unless the case says otherwise).

Every input photo is an **AI-generated sample garment**, never a customer or third-party photo. The inputs made on 2026-10-01 (fal `nano-banana`) were kept, so old and new results come from the same photos; only G9 and G10 have new inputs (GPT Image 2.5 text to image, and for G10 the collar photo is an edit of its input).

Rule: one fixed input per garment; a result is the best of up to 3 attempts (every published result on 2026-10-02 is attempt 1); anything that differs from the input is disclosed under the image (`note` in `src/config/apparel-examples.ts`). Full-size files and the call log (model, prompt, settings, cost, time) are in `.examples-cache/` on the machine that made them; they are not committed. The 2026-10-01 nano-banana results are archived there in `nano-banana/`.

## Cost

Measured from APIMart's `cost` field on every task: **$0.0085 per image** at 1K, reference photos free.

| Run on 2026-10-02                                                                      | Paid calls | Cost        |
| -------------------------------------------------------------------------------------- | ---------- | ----------- |
| Model tests (token route at low quality, ext 1K and 2K)                                | 6          | $0.0748     |
| G1–G8, F1–F7, first pass                                                               | 15         | $0.1275     |
| G4, G7, F2, F3, F4 again after the prompt and light gray fixes below; P1–P6 both tools | 17         | $0.1445     |
| G9 and G10 (input, collar photo, result)                                               | 5          | $0.0425     |
| **Total**                                                                              | **43**     | **$0.3893** |

Prices measured that day: token-priced `gpt-image-2.5-sunburst` costs $0.0124–0.0133 an image even at `quality: low`, because every input photo is billed as 1024 image tokens (about $0.008) whatever its size; `gpt-image-2.5-ext` is a flat $0.0085 at 1K and $0.014 at 2K.

## Cases

Input scene for P1–P6: _A clean, realistic photo taken by a small online clothing seller: soft even daylight, a plain light gray wall, the whole garment and its support in frame with space around it, centered, front view. No person, no props, no text, no logo, no watermark._ G and F cases use the home-photo scene in the script (`SCENE`).

| Case  | Garment, input                                                                       | Settings                                   | Note                                                |
| ----- | ------------------------------------------------------------------------------------ | ------------------------------------------ | --------------------------------------------------- |
| P1    | navy polo, mannequin                                                                 | ghost + flat lay                           | —                                                   |
| P2    | charcoal crew neck T-shirt, mannequin                                                | ghost + flat lay                           | —                                                   |
| P3    | off-white oxford shirt, hanger                                                       | ghost + flat lay, close-up P3D             | neck label kept, its small text not                 |
| P4    | navy midi dress, dress form                                                          | ghost + flat lay                           | —                                                   |
| P5    | cream chore jacket, hanger                                                           | ghost + flat lay                           | —                                                   |
| P6    | pink knit sweater, mannequin                                                         | ghost + flat lay                           | —                                                   |
| G1–G8 | see `cases` in the script                                                            | ghost, as listed there                     | —                                                   |
| G9    | denim trucker jacket, mannequin                                                      | ghost, **45° view**                        | —                                                   |
| G10   | heather gray T-shirt, mannequin, **plus a collar photo** with a black "M" size label | ghost                                      | the label in the result comes from the collar photo |
| F1–F7 | see `cases` in the script                                                            | flat lay; F2 light gray, F4 wood, F6 linen | —                                                   |

G10's collar photo prompt: _A close-up photo of the inside of the back neck of this same T-shirt, taken off the mannequin and held open by hand from above: the inner back neck with its neck tape and a small black woven label sewn at the center that shows only the size M in white._ The "before" image shows it as an inset.

## What we learned

- GPT Image 2.5 keeps color, prints and fabric texture much closer to the input than nano-banana did, and on mannequin photos it no longer invents neck labels: 0 of the 2026-10-02 results got one, where nano-banana labelled the polo (P1), the dress (P4) and the sweater (P6) on every try. The back print on G8, lost by nano-banana, is kept.
- The "plain inner back" wording, written for nano-banana, also wiped real labels that the photo shows (G4, G7, F3, F4 first pass). Hanger and flat lay photos now get `VISIBLE_INNER_BACK` ("exactly as the photo shows it, with … anything sewn there"); the second pass kept those labels. Mannequin and worn photos keep the plain wording.
- Asked for a light gray background, the model drew a bluish gradient (F2 first pass). It now always draws white, and `processResult` repaints the background with a flood fill from the edges, so light gray is exactly #F2F2F2.
- Small text on a real label (P3) is not reproduced.
- A collar photo makes the model copy the real label (G10), which is why the tool offers it instead of an automatic label check: the check was a second paid call and the $0.01 cap leaves no room for one.

## Rebuilding

```bash
./node_modules/.bin/tsx --env-file=.env.development scripts/make-examples.ts G1 F2   # remakes cases whose "after" file is missing
./node_modules/.bin/tsx --env-file=.env.development scripts/make-examples.ts P2      # one new attempt per unpicked result
./node_modules/.bin/tsx --env-file=.env.development scripts/make-examples.ts pick P2 ghost 1
```

`APIMART_API_KEY` must be in `.env.development` (git-ignored). The P3D close-up is a crop of `p3-ghost.png` (left 560, top 150, 930 × 930, resized to 1024).

## C1–C8 garment-category sets (2026-10-02)

Eight AI-generated sample garments, each reused as the fixed input for front ghost mannequin, 45° ghost mannequin, and white-background flat lay. Jeans omit the 45° shot. These are demonstration samples, never customer images. All 31 initial calls use the current live model `gpt-image-2.5-ext`, version `sunburst`, resolution `1K`, through APIMart; result prompts come from the unchanged `buildPrompt()` and results use the unchanged `processResult()`. Result settings: white, 1:1, standard padding; front/angle as applicable, flat lay with its normal soft shadow. No retouching, recoloring, compositing, or manual garment repair is applied. Public copies are only resized to 1024px and JPEG-compressed, matching the existing script. Full-size pipeline outputs remain in the ignored `.examples-cache/`.

Source prompts below each append the existing `PAIR_SCENE`: clean seller photograph, soft even daylight, plain light-gray wall, full garment and support in frame, front view, no person/props/text/logo/watermark.

| Set | Category          | Fixed original prompt                                                                                                                                               |
| --- | ----------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| C1  | t-shirt           | A burgundy short-sleeve cotton T-shirt with a V-neck, no print, on a white mannequin torso on a stand.                                                              |
| C2  | hoodie            | A cobalt blue zip-front cotton hoodie with silver zipper and two separate front pockets, hood down, on a white mannequin torso on a stand.                          |
| C3  | denim-jacket      | A black washed denim trucker jacket, buttoned, with copper buttons and two chest flap pockets, on a wooden hanger.                                                  |
| C4  | dress             | An emerald green sleeveless knee-length A-line cotton dress with a square neckline and a plain fitted waist, on a white dress form on a stand, full length visible. |
| C5  | jeans             | A pair of ecru cream wide-leg high-waisted jeans with five pockets and a metal waist button, on a clip hanger, full length visible.                                 |
| C6  | knit-sweater      | A brick red long-sleeve rib-knit sweater with a mock neck and ribbed cuffs, on a wooden hanger.                                                                     |
| C7  | polo              | A deep purple short-sleeve cotton pique polo shirt with a two-button placket and ribbed collar, on a white mannequin torso on a stand.                              |
| C8  | button-down-shirt | A caramel brown long-sleeve cotton button-down shirt with white buttons, buttoned front and one chest pocket, on a wooden hanger.                                   |

A 45° shot synthesizes the side hidden in its single front photo. Every such result discloses that limitation in `note: unseen_side` in all six languages; those side details are not evidence of exact garment preservation. Individual front/flat-lay differences and selected attempts are recorded in the visual review table in the external PR #34 visual review.

Generation is explicitly invoked with C identifiers; no category request runs by default. Each paid request is durably logged to `.examples-cache/log.jsonl` before POST (uncertain), immediately after receiving its task ID, and when the actual cost returns. A restart queries that task again; it never repeats an uncertain POST. Missing/invalid cost stops all new spending. Historical costs are validated; a new request is refused if it would exceed the fixed $0.35 budget. A download failure resumes the already-paid task and costs nothing additional. Each result is limited to 3 attempts; `category-pick` publishes the selected result with its attempt recorded.

```bash
./node_modules/.bin/tsx --env-file=.env.development scripts/make-examples.ts C1 C2 C3 C4 C5 C6 C7 C8
./node_modules/.bin/tsx --env-file=.env.development scripts/make-examples.ts category-pick C1 ghost 1
```

Actual C-set cost: **$0.2635** = 31 calls × $0.0085 (8 sample originals + 23 results). No paid retries; every result selected attempt 1. Temporary network/query/download errors resumed existing task IDs. All costs are confirmed in `.examples-cache/log.jsonl` and exported to an external ledger linked in PR #34. No provider image URLs or credentials are committed. Visual differences: C1 flat lay has a shallower V-neck than its original; C2 flat lay closes the zipper farther; C3 denim grain/wash and C7 piqué weave differ; each is disclosed on the page in all six languages. All seven angled images disclose synthesized, unverified hidden sides. The remaining visible front/flat-lay garment details have no material design difference observed, rather than a guarantee of exact fidelity.

## Homepage visibility (2026-10-03)

The first examples section now shows P3F, F7 and F4 as static input/result
pairs in all six languages. Every flat lay is visible without a button or
horizontal swipe; the phone layout stacks the three pairs. F7 demonstrates
a worn input, and F4 demonstrates a wood background. The existing input
and result image files are unchanged. The hero still starts with P2's ghost
mannequin result; its hint points to the flat lay switch, and its automatic
intro sweep has been removed. The flat lay tool page also shows three
existing results before the upload area. This presentation change required
no paid image generation.

## D1–D12 seller-phone samples and M1–M4 resolution pairs (2026-10-03)

Approved by the owner before any paid generation. Each input uses the 1K GPT Image 2.5 ext route (`gpt-image-2.5-ext`, `sunburst`). These are fictional AI-generated sample garments, not customer or licensed brand photographs.

The following exact scene sentence is appended to every input prompt:

> An ordinary small clothing seller taking a smartphone photo at home, not a studio catalogue. Mildly imperfect framing and realistic fabric wrinkles, all parts of the garment and its support fully visible with room around every edge. No face, no real brand names or logos, no writing, no watermark. The only decoration is the garment design specified here.

| Set | Input     | Exact garment and home-scene prompt                                                                                                                                                                                                                                                                                                                                           | Result settings                                                            |
| --- | --------- | ----------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | -------------------------------------------------------------------------- |
| D1  | mannequin | An ivory short-sleeve crew-neck T-shirt with three simple burnt-orange geometric shapes printed together at the centre of the chest, on a white mannequin torso. A home window at the left provides natural light; the phone is tilted a little. Front view.                                                                                                                  | ghost: white, 1:1; flatlay: white, 1:1                                     |
| D2  | mannequin | A blue-and-white fine vertically striped long-sleeve collared shirt, with six white front buttons and one left chest pocket, on a white mannequin torso beside a household wardrobe. Warm indoor lamplight, mild uneven shadows. Front view.                                                                                                                                  | ghost: white, 1:1; angle: white, 1:1; flatlay: lightgray, 4:5              |
| D3  | mannequin | A mustard-yellow short puffer jacket with horizontal padded channels, a black central zipper and two zip pockets, on a white mannequin torso in the corner of a home room. Natural light from a side window. Front view.                                                                                                                                                      | ghost: white, 1:1; back: white, 1:1; flatlay: linen, 3:4                   |
| D4  | hanger    | A khaki long double-breasted trench coat with six dark front buttons in two columns, a tied fabric belt and two hip pockets, hanging on a wooden hanger from a hook behind a bedroom door. Slight fabric creases, diffuse daylight. Front view.                                                                                                                               | ghost: white, 1:1; angle: white, 1:1; back: white, 1:1; flatlay: wood, 3:4 |
| D5  | hanger    | A sage-green cable-knit cardigan with a V-shaped front opening, five cream buttons and long sleeves, hanging on a wooden hanger in front of a household wardrobe door. Visible cable-knit stitches in natural window light. Front view.                                                                                                                                       | ghost: white, 1:1; angle: white, 1:1; flatlay: white, 4:5                  |
| D6  | hanger    | A terracotta long-sleeve midi shirt dress with a pointed collar, seven cream front buttons, a tied fabric waist belt and two side pockets, hanging on a wooden hanger over a home door frame. Slight warm indoor colour cast. Front view, entire dress visible.                                                                                                               | ghost: white, 1:1; flatlay: lightgray, 3:4                                 |
| D7  | flatlay   | Light-blue washed denim shorts with two front scoop pockets, one small coin pocket, one metal waist button and folded cuffs, laid on a home wooden floor. Side-window daylight, a slightly tilted phone view from above. Front side up.                                                                                                                                       | ghost: white, 1:1                                                          |
| D8  | flatlay   | A burgundy pleated knee-length skirt with a plain waistband, laid out on a lightly wrinkled pale cotton bed sheet in a bedroom. Natural daylight, slightly off-centre phone view from above. Front side up.                                                                                                                                                                   | ghost: white, 1:1                                                          |
| D9  | flatlay   | A pale-yellow short-sleeve infant romper with a round neck, three ivory snaps at the crotch and a tiny plain patch pocket on the left chest, laid out on slightly wrinkled cotton cloth beside a home window. Photograph from above, front side up, no person.                                                                                                                | ghost: white, 1:1                                                          |
| D10 | worn      | An adult wearing a dusty-rose ribbed sleeveless athletic tank top with a round neckline and black shorts, standing in a bedroom in natural window light. Crop strictly below the neck, no chin or face; the full tank top and hem are visible. Front view, arms held slightly away from the sides.                                                                            | flatlay: linen, 4:5                                                        |
| D11 | worn      | An adult wearing charcoal-grey jogger sweatpants with a cream drawstring, two side pockets and elastic ankle cuffs, standing on a home wooden floor. Photograph from the waist to below the feet; no upper body or face. Mild warm indoor light, front view.                                                                                                                  | flatlay: white, 3:4                                                        |
| D12 | worn      | An adult wearing a lavender crew-neck long-sleeve sweatshirt with one small embroidered white five-petal flower and green stem on the left chest, with plain dark trousers, in a home room under slightly warm lamplight. Crop strictly below the neck, no chin or face; both cuffs and the whole sweatshirt hem visible. Front view, arms held slightly away from the sides. | flatlay: wood, 1:1                                                         |

All tool prompts are built with the same live `buildPrompt()` used by the website. Every result uses the unchanged `processResult()`; the public copy only adds an inside-1024px resize and JPEG quality 84 compression. No manual retouching, garment repair, recoloring or compositing is applied. Full provider bytes, full pipeline outputs, all attempts and the durable JSONL ledger are kept outside the repository.

M1 reuses D1 flat lay (print), M2 D2 flat lay (stripes), M3 D5 front ghost (knit), and M4 D12 flat lay (embroidery). Their standard requests reuse the selected basic call’s exact input hash, prompt and settings and change only the resolution to 2K. Both processed files are 2048px on the short edge; basic is an upscale of a lower-resolution generation. Web copies are at most 1024px, so no visible quality improvement is promised.

Run/status/pick commands use an external `EXAMPLES_CACHE_DIR`. The campaign has a distinct cumulative $4.00 cap in the existing JSONL ledger; every request is fsynced before submission, unresolved requests or missing costs stop new spending, and task-query/download recovery never repeats a paid POST. A new attempt requires an inspected defect, a changed live prompt and a recorded retry reason. Maximum three attempts per image.

The scene prompts describe the requested inputs; the fixed generated photographs are the reference actually sent to the tool. D2 has five visible front buttons (scene requested six); D4 has seven (scene requested six); D6 has seven. Magnified inspection confirms D12 has five flower petals, a yellow centre and two green leaves. All inputs are complete, unbranded and have no face.

| Set              | Paid calls including input and all attempts | APIMart actual USD | Selected result attempts                |
| ---------------- | ------------------------------------------: | -----------------: | --------------------------------------- |
| D1               |                                           3 |            $0.0255 | ghost: 1, flatlay: 1                    |
| D2               |                                           5 |            $0.0425 | ghost: 1, angle: 2, flatlay: 1          |
| D3               |                                           5 |            $0.0425 | ghost: 1, back: 1, flatlay: 2           |
| D4               |                                           5 |            $0.0425 | ghost: 1, angle: 1, back: 1, flatlay: 1 |
| D5               |                                           4 |            $0.0340 | ghost: 1, angle: 1, flatlay: 1          |
| D6               |                                           3 |            $0.0255 | ghost: 1, flatlay: 1                    |
| D7               |                                           2 |            $0.0170 | ghost: 1                                |
| D8               |                                           2 |            $0.0170 | ghost: 1                                |
| D9               |                                           2 |            $0.0170 | ghost: 1                                |
| D10              |                                           2 |            $0.0170 | flatlay: 1                              |
| D11              |                                           2 |            $0.0170 | flatlay: 1                              |
| D12              |                                           3 |            $0.0255 | flatlay: 2                              |
| M1 (D1 flatlay)  |                                           1 |            $0.0140 | standard: 1                             |
| M2 (D2 flatlay)  |                                           1 |            $0.0140 | standard: 1                             |
| M3 (D5 ghost)    |                                           1 |            $0.0140 | standard: 1                             |
| M4 (D12 flatlay) |                                           1 |            $0.0140 | standard: 1                             |

Actual total: **$0.3790 from 42 paid image calls** (38 × 1K at $0.0085 + 4 × 2K at $0.014), below the $4.00 hard cap. This includes all twelve generated inputs and three extra result attempts. No unresolved or missing costs remain. Temporary task-query/download errors resumed the original task IDs without another paid POST.

Three earlier outputs are not selected: D2 angle attempt 1 was too close to frontal; D3 flat lay attempt 1 stretched the pocket zips; D12 flat lay attempt 1 was superseded by attempt 2. The D12 retry was triggered by an incorrect initial small-image petal count: a later magnified comparison proves that the input and both outputs all have five petals. That unnecessary retry is included in the actual cost and retained in the ledger and contact sheet. D12 attempt 2 was chosen for its sleeve/neckline presentation. No complete garment group was withheld. D3 flat lay attempt 2 still lengthens the pocket zips; its six-language note explicitly says so.

The actual live prompt was changed before each paid retry. D2 angle now explicitly requests a foreshortened front, visible right side and receding far shoulder. D3 added original ease, visible fastener counts, pocket outlines and zipper length relative to its panel. D12 added fixed-artwork shape/petal/leaf counts and arrangement. The back-view prompt now infers a plain, unverified rear from a front-only reference, rather than claiming that the input already shows the back. These changes are in `src/config/apparel.ts`; all actual per-call prompt strings, settings and retry reasons remain in the external durable ledger. M1–M3 deliberately reuse their selected basic call’s historical prompt, rather than the later revision, so each comparison stays matched.

Every selected result was inspected against its fixed input for colour, cut, collar/hem/sleeves, print/embroidery geometry and placement, fastener counts, pockets and fabric. All observed differences, all inferred hidden sides/backs and selected attempts are displayed in English, Chinese, Spanish, Portuguese, Vietnamese and Japanese. M1 print clarity is not noticeably different at web size; M2 has smoother but more widely spaced stripes, not a consistent detail improvement; M3 has stronger stitch contrast with changed cable placement; M4 has clearer collar rib but flatter flower stitching, with no obvious web-size embroidery improvement.

Homepage: D1F, D6F and D12F are static, with a worn input and wood background; D1 ghost remains the initial hero result without an entrance animation. Ghost tool examples: D1G, D5G, D7G, D4A. Flat lay tool examples: D1F, D5F, D10F, D12F. Existing G/F/P/C examples remain. The examples page adds category/input/tool/background filters and four server-rendered input/basic/standard comparisons. Whole garments use contain sizing; result panels take two-thirds of each before/after plate.

External evidence directory: `/private/tmp/ghost-examples-v2-2026-10-03`. `contact-sheets/D1.png` through `D12.png` contain the fixed input and every result attempt (plus matched standard results); `M1.png` through `M4.png` contain input, selected basic and all standard attempts. Full provider bytes and unchanged live pipeline files are in `cache/`, with `cache/log.jsonl`. A byte-for-byte offline reproduction checks live processing and the sole public resize/JPEG step, plus identical source hashes/prompts/settings for all four resolution pairs. Screenshots, contact sheets, ledgers and validation reports are outside Git.

## D13–D20 professional seller-phone samples and M5–M12 matched pairs (2026-10-03)

The owner approved this batch with a hard **$1.50** cap inside the same **$4.00** campaign, and explicitly approved the D20 two-step flow. The first batch used 42 calls / $0.3790. All new main results request standard mode, 2K; seller-phone inputs and matched basic results request 1K. All calls use APIMart `gpt-image-2.5-ext`, version `sunburst`. Output prompts use the live `buildPrompt()`; `processResult()` is unchanged. Public copies only add the existing inside-1024px resize and JPEG quality 84 compression. No garment retouching, recoloring, manual repair or result compositing is applied. These are fictional AI-generated garments, with no real brands, text or faces.

The exact common scene appended to every new input is:

> An attentive small clothing seller taking a clear smartphone photograph at home, not studio lighting. Ample soft natural daylight, simple domestic background, thoughtfully arranged garment with its real texture and seams visible. All parts of the garment fully in frame with generous space at every edge. No face, no chin, no real brand names or logos, no writing, no watermark. The only decoration is the garment design specified here.

| Set | Input | Exact selected-source scene prompt | Standard result settings |
| --- | --- | --- | --- |
| D13 | mannequin | A premium charcoal-grey wool herringbone single-breasted tailored blazer on a plain white mannequin torso, photographed carefully with a smartphone beside a bright home window against a simple light wall. Notched lapels, two dark horn front buttons, two welt hip pockets with flaps, one small left chest welt pocket, three small cuff buttons per sleeve, fine understated pick stitching along the lapels and pocket flaps. The dense small herringbone weave is visibly woven, not a printed pattern. The blazer has a natural tailored shape, pressed but not artificially perfect, both sleeves and the whole hem visible. Straight-on front photo, generous space around the full garment. | ghost: mannequin, white, 4:5; angle: mannequin, white, 4:5 (withheld); flatlay: mannequin, white, 4:5 |
| D14 | hanger | A champagne-beige pure silk satin long-sleeve tie-neck blouse carefully arranged on a plain wooden hanger on a household wardrobe door, photographed with a smartphone in generous indirect daylight from a nearby window. A soft narrow neck tie tied in a modest loose bow, five small pearlescent front buttons, narrow buttoned cuffs and a softly curved hem. Fine French-seam construction, a subtle natural silk lustre with small draping folds, no glitter, no plastic shine. Both sleeves hang naturally away from the sides; the bow, cuffs and full hem are visible. Simple pale background, straight-on photo of the whole blouse with room around it. | ghost: hanger, white, 4:5; angle: hanger, white, 4:5; flatlay: hanger, linen, 4:5 |
| D15 | mannequin | A deep oxblood supple lambskin leather biker jacket on a plain white mannequin torso, photographed carefully with a smartphone in a bright ordinary home room near a large window. An asymmetrical silver main zipper closed to the lapel, two diagonal zipped hip pockets, one short horizontal zipped chest pocket, small silver lapel snaps and zipped cuffs. Fine double topstitching traces the panels, visible natural fine leather grain and softly broken-in folds, matte silver hardware, no belt, no writing. The jacket is neatly settled on the mannequin, with the full sleeves and complete hem visible. Simple pale wall behind it, even window daylight, frontal view with space around the garment. | ghost: mannequin, white, 4:5; angle: mannequin, white, 4:5; flatlay: mannequin, wood, 4:5 |
| D16 | hanger | A deep teal fine-gauge rib-knit sleeveless midi dress neatly arranged on a smooth wooden hanger at a home door frame, photographed carefully with a smartphone in bright natural daylight. A square neckline with a narrow knitted binding, closely spaced vertical ribs, a softly shaped waist, a modest A-line skirt, a straight knitted hem and small tidy armhole bindings. The yarn is dense, soft and visibly knitted, with a subtle alternating rib structure and no print, buttons or embellishments. The entire dress from hanger to below the hem is visible, with no folds hiding the front. Simple pale door, frontal photo, comfortable space on every side. | ghost: hanger, white, 3:4; flatlay: hanger, linen, 3:4 |
| D17 | mannequin | A warm ivory tonal floral-jacquard tailored waistcoat on a plain white mannequin torso, carefully photographed with a smartphone against a simple light wall beside a home window. A V-shaped front, four small dark brown horn buttons, two narrow horizontal welt pockets, gently pointed front hem tips and fine matching topstitching. The small jacquard leaf-and-flower motifs are woven into the cloth in the same ivory colour, visible through subtle texture, not bright embroidery and not printed. Neatly pressed fabric, natural fitted waistcoat proportions. All armholes, buttons, pockets and both hem tips visible, whole garment and support in the frame with space around them, frontal daylight photo. | ghost: mannequin, white, 4:5 |
| D18 | hanger | An olive-green linen-cotton full-length utility jumpsuit, carefully smoothed and arranged on a sturdy plain wooden hanger on a hook behind a home door, photographed with a smartphone in bright window daylight. A pointed collar, five small brown coconut front buttons above the waist, two rectangular chest patch pockets, two large hip patch pockets, a self-fabric waist belt tied simply, full-length gently tapered legs and plain ankle hems. Visible fine linen slubs, tidy double seams along the pockets and leg panels, relaxed adult proportions. The whole jumpsuit from collar through both ankle hems is fully visible and separated from the simple light door behind it. Straight-on photo with generous room around both sleeves and legs. The visible inside back neck is entirely uninterrupted olive fabric: absolutely no woven neck label, size label, brand label, hang tag, letters or numbers anywhere on this fictional garment. | ghost: hanger, white, 3:4; flatlay: hanger, wood, 3:4 |
| D19 | mannequin | A rust-red premium French-terry half-zip athletic tracksuit top, without a hood, on a plain white mannequin torso. A small stand collar, one short matte silver centre zipper, curved raglan sleeves, narrow cream piping following the shoulder and sleeve seams, ribbed cuffs and ribbed hem, no pockets and no decoration. The cotton fabric has a dense soft surface with realistic fine grain, the ribbing and parallel seam stitches are clearly visible. Carefully straightened and photographed with a smartphone near a home window in bright even daylight, a simple pale wall behind. Complete neck, sleeves, cuffs and hem visible with space around the garment, straight-on front view. | ghost: mannequin, white, 1:1 |
| D20 | worn | An adult wearing an ecru linen longline tunic in a bright ordinary bedroom, photographed carefully with a smartphone from strictly below the neck to mid-thigh, no chin and no face. The whole tunic and both cuffs are visible above plain dark trousers; the arms are held a little away from the sides. A short stand collar, a half-length front placket with four small fabric-covered buttons, three-quarter sleeves with narrow cuffs, a straight hem with short side slits, and one delicate tonal sage-green embroidered leafy sprig on the left chest. The sprig has one slender stem and six small oval leaves, three on either side, made of fine satin stitches. Visible natural linen slubs, tidy matching seams, thoughtfully smoothed but still a real worn garment. Bright indirect window daylight, simple pale background, frontal view with room around every edge of the tunic. | flatlay: worn, wood, 4:5; ghost: flatlay, white, 4:5 |

All settings use standard padding. Ghost uses white without a shadow, front except the D14 and D15 published 45° views. Flat lay uses a soft shadow. The input prompts above describe requests, not guaranteed generated details: D13 actually has two body buttons, three on each cuff and three pockets; D14 has six visible front buttons and one per cuff; D15 has four lapel snaps and six zippers; D17 has four buttons and two welt pockets; D18 selected input has four buttons and four patch pockets; D19 has one half zipper; magnified D20 inspection confirms **five** leaves and four covered buttons. Actual fixed images, rather than requested scene counts, are the references for every visual review.

D20 follows two steps: the original worn photo makes a standard wood flat lay; the selected full, untouched live-pipeline flat lay is the actual ghost input (`inputType: flatlay`). The D20G card shows that intermediate flat lay as its input and explains both steps in all six languages. It inherits the first-stage changes and adds its own. D20 is excluded from same-input two-tool groups and the hero.

| Set (includes matched basic) | Submitted calls, including all attempts | APIMart actual USD | Selected attempts |
| --- | ---: | ---: | --- |
| D13 | 6 | $0.0730 | input: 1, ghost: 1, flatlay: 1, M5 basic: 1 |
| D14 | 5 | $0.0590 | input: 1, ghost: 1, flatlay: 1, angle: 1, M6 basic: 1 |
| D15 | 6 | $0.0590 | input: 1, ghost: 1, angle: 1, flatlay: 1, M7 basic: 2 |
| D16 | 4 | $0.0450 | input: 1, ghost: 1, flatlay: 1, M8 basic: 1 |
| D17 | 3 | $0.0310 | input: 1, ghost: 1, M9 basic: 1 |
| D18 | 5 | $0.0535 | input: 2, ghost: 1, flatlay: 1, M10 basic: 1 |
| D19 | 3 | $0.0310 | input: 1, ghost: 1, M11 basic: 1 |
| D20 | 4 | $0.0450 | input: 1, flatlay: 1, ghost: 1, M12 basic: 1 |

Actual second-batch total: **$0.3965 from 36 submitted calls**: 35 successful image calls (17 × 1K at $0.0085 + 18 × 2K at $0.0140), plus one capacity failure confirmed by APIMart at $0 with no image. Campaign total: **$0.7755 from 78 submissions**, 77 successful images and one zero-fee failure. Every cost is returned by APIMart; no unknown cost or unresolved call remains. No new paid work is needed.

D18 input attempt 1 invented a black neck tag with white lettering. It is withheld; its scene was changed to explicitly forbid all neck, size, brand and hang tags before selecting attempt 2. D13 angle attempt 1 lost the chest welt pocket; the live angle prompt was strengthened to preserve visible chest and hip pockets before attempt 2, but the welt opening still could not be clearly verified. Both D13 angle outputs are withheld; stop after two rather than chase a third. D14 supplies the second published angle. All rejected images remain in external contact sheets.

M7 basic attempt 1 ended in the APIMart capacity error “Model capacity is temporarily full. Please retry shortly.” The original task was queried, actual cost was explicitly 0 and no image existed. All new submissions stopped for reconciliation. After offline guard verification, an explicit attempt 2 retained exactly the historical standard prompt, input and settings so the pair stays matched. This failure remains in the ledger, counts toward the three-attempt maximum, and is explained in all six page notes. The script permits a new attempt after a zero-fee no-image terminal failure only with an explicit recorded reason; it does not automatically retry. Unknown/missing costs, uncertain submissions and nonzero-fee failures continue to block new spending.

The cumulative and batch budgets share the original durable JSONL ledger and lock. Every paid request is fsynced with reserved cost before POST; its task ID is saved immediately, actual returned cost is saved on settlement, and query/download recovery never repeats the paid POST. Both caps, all historical costs and pending reservations are checked before each request. Visual-defect retries require changed live prompts and a reason; maximum three attempts per image.

| Comparison | Same actual input | Standard 2K | Basic 1K | Web-size observation |
| --- | --- | --- | --- | --- |
| M5 | D13 fixed original | D13 ghost | M5 basic, attempt 1 | Standard has stronger but coarser herringbone contrast; basic is softer. The clarity difference is not obvious at web size; stronger contrast does not mean more faithful fabric. |
| M6 | D14 fixed original | D14 flatlay | M6 basic, attempt 1 | Standard has slightly stronger silk highlights; basic is softer. Bow folds and hem differ, but detail improvement is not obvious at web size. |
| M7 | D15 fixed original | D15 ghost | M7 basic, attempt 2 | Leather grain, zipper placement and panel edges look close; folds differ slightly. The clarity difference is not obvious at web size. |
| M8 | D16 fixed original | D16 ghost | M8 basic, attempt 1 | Rib definition is close. Basic has a slightly wider skirt and different neckline and hem folds; the clarity difference is not obvious at web size. |
| M9 | D17 fixed original | D17 ghost | M9 basic, attempt 1 | Both redraw the jacquard pattern. Basic has slightly stronger floral contrast; standard looks softer. The clarity difference is not obvious at web size; neither verifies the original motif placement. |
| M10 | D18 fixed original | D18 flatlay | M10 basic, attempt 1 | Basic is slightly darker and has different belt folds and pocket outlines. Linen and seam clarity are close; the difference is not obvious at web size. |
| M11 | D19 fixed original | D19 ghost | M11 basic, attempt 1 | The zipper, piping and ribbing look similarly clear; sleeve folds and collar shape differ slightly. The clarity difference is not obvious at web size. |
| M12 | D20 fixed original | D20 flatlay | M12 basic, attempt 1 | Standard has stronger linen texture contrast; basic is softer. Embroidery and side-slit shapes differ, but detail improvement is not obvious at web size. Both retain five leaves and four buttons. |

Each basic call reuses its selected standard call’s exact source file and SHA-256, historical prompt and all settings. Only requested provider resolution changes. The unchanged live pipeline delivers a 2048px short edge for both modes; the 1K/2K page labels denote the requested generation mode, not a measured resolution or a guarantee that standard preserves more detail. These web copies are at most 1024px. All eight new comparisons state that the clarity/detail difference is not obvious at web size, alongside specific observed color, texture or shape differences.

| Selected result | Observed difference from its actual input (also displayed in all six languages) |
| --- | --- |
| D14G | The silk looks warmer and glossier; the bow loops are rebalanced, folds smoother and shoulders rounder. The six visible front buttons in the input and one button on each cuff remain, with some front buttons behind the bow. |
| D15G | The leather is brighter and redder, with redrawn grain and creases, a slimmer waist and slightly changed hip-zip angles. Four lapel snaps and six zippers remain. The inner collar is inferred by AI. |
| D17G | The ivory is brighter, the floral-jacquard outlines and placement are redrawn, and the waist is more fitted. Four front buttons and both welt pockets remain. The inner fabric unseen on the mannequin is inferred by AI. |
| D13G | The herringbone is redrawn coarser and with stronger contrast; the waist is more fitted and the shoulders rounder. The two front buttons, three buttons on each cuff and three pockets remain. The inner collar is inferred by AI. |
| D16G | The teal is more vivid, the square neckline slightly deeper and the waist more fitted. Rib alignment and hem folds are redrawn. No fasteners or pockets are added; the dimensional form is generated by AI. |
| D18G | The olive is lighter; linen slubs, pocket outlines and belt knot/ends are redrawn, with a slimmer waist and more symmetrical legs. Four front buttons and four patch pockets remain. The text-free sample input is attempt 2. |
| D19G | The rust is brighter and redder, the surface smoother, and the piping and folds rearranged. The collar is stiffer and waist more fitted. The single half zip remains; no hood or pockets are added. The inner collar is inferred by AI. |
| D20G | A two-step result: this ghost mannequin uses the selected standard flat lay as its input. Compared with that flat lay, shoulders are rounder, the waist narrower and side slits longer; linen grain and embroidery stitches are redrawn again. Five leaves and four buttons remain, along with the first step’s colour and texture changes. |
| D13F | The weave has stronger contrast, the shoulders and waist are more symmetrical, and the hem lies flatter. Both front buttons, three buttons on each cuff, the chest welt and both hip pockets remain. The inner neck is inferred by AI. |
| D14F | On linen, the silk looks warmer and glossier; the bow, sleeve folds and curved hem are rearranged into a flatter, more symmetrical outline. The six front buttons and one button on each cuff remain, with the upper buttons partly covered by the bow. |
| D15F | On wood, the leather is brighter and redder with recreated grain and folds; the waist is slimmer and the hip zips slightly longer. Four lapel snaps and six zippers remain, with the sleeves spread into a flatter outline. |
| D16F | The teal is more vivid, the neckline and waist more symmetrical and fitted. Neck binding, rib alignment and hem waves are redrawn on the linen surface; no fasteners or pockets are added. |
| D18F | On wood, the olive is lighter and the fabric slubs, seams, pocket outlines and belt knot/ends are redrawn. The waist and legs are more symmetrical. Four front buttons and four patch pockets remain; the text-free sample input is attempt 2. |
| D20F | The person is removed, but the ivory is warmer, linen slubs coarser and the embroidered sprig larger with redrawn leaf angles and stitches. All five leaves and four front buttons remain. Sleeves and hem are rearranged and side slits lengthened; the hidden inner collar is inferred by AI. |
| D14A | The silk is warmer and glossier; the bow, folds and curved hem are rearranged. Visible buttons remain. The side not shown in the front photo and the inner collar are inferred by AI; side seams cannot be verified from this input. |
| D15A | The chest zip remains visible, but the leather is brighter, its grain and creases redrawn, and the waist more fitted. The side and inner collar unseen in the single front photo are inferred by AI; the side seams are unverified. |
| M5 | The blazer is slightly darker and softer; the weave and lapel folds are redrawn and the waist is more fitted. Two front buttons, three per cuff and three pockets remain. The inner collar is inferred by AI. |
| M6 | The silk is warmer and glossier than the input; the bow is smaller and rebalanced, with folds and hem rearranged. The six front buttons and one per cuff remain, partly covered by the bow. |
| M7 | The leather is brighter and redder, with grain and creases redrawn and a narrower waist. Four lapel snaps and six zippers remain; the inner collar is inferred by AI. Attempt 1 failed due to service capacity and produced no image; attempt 2 is shown. |
| M8 | The teal is more vivid, the neckline slightly deeper and the waist more fitted; ribs and hem folds are redrawn. No fasteners or pockets are added. The volume and inner neckline are inferred by AI. |
| M9 | The ivory is brighter, floral motifs and their placement are redrawn, and the waist is more fitted. Four buttons and two welt pockets remain. The patterned inner fabric is inferred by AI. |
| M10 | The olive is lighter; linen slubs, seams and pocket outlines are redrawn. The belt knot and ends are rearranged and the waist and legs more symmetrical. Four buttons and four patch pockets remain. The fixed input is attempt 2. |
| M11 | The rust is brighter and redder, with a smoother surface, redrawn piping and folds, a stiffer collar and more fitted waist. The single half zipper remains; no hood or pockets are added. The inner collar is inferred by AI. |
| M12 | The ivory is warmer and the linen weave redrawn. The sprig, leaf angles and stitches are reshaped, while five leaves and four buttons remain. Sleeves and hem are rearranged and side slits lengthened. The hidden inner neckline is inferred from the worn photo. |

Current curated placement supersedes the earlier batch’s placement: homepage static pairs D13F (white), D14F (linen), D20F (wood, worn input), visible without clicking at desktop and phone sizes. Hero direct pairs are D14, D15 and D13, starting with D14. Ghost tool: D13G, D14G, D20G, then G10 before D4A. Flat lay tool: D15F, D14F, D20F, D12F, with three standard results before upload. Existing published cases remain. The gallery adds the eight new categories and eight matched comparisons M5–M12 to the original four.

The homepage result switch mounts the selected result with its matching label and loads that image eagerly, removing overlapping hidden result layers. Every retained hero garment has distinct inspected ghost and flat-lay files from the same actual input. Browser checks switch both outputs for all three garments in all six languages on desktop and phone, confirm the active filename and decoded pixels, and inspect screenshots.

Live prompt changes remain confined to three segments in `src/config/apparel.ts`: `KEEP_GARMENT` (ease, fastener/pocket geometry, fixed embroidery/print arrangement), `ghostView.angle` (clear turned view and preserving visible chest/hip pocket openings), and `ghostView.back` (front-only backs explicitly inferred without moving front closures/artwork to the back). They apply to new user generations; stored outputs remain unchanged. The tool back option now explains front-only inference and recommends uploading an actual back photo, in all six languages. These instructions improve direction but do not guarantee fidelity.

External evidence directory: `/private/tmp/ghost-examples-v2-2026-10-03/batch2`. `contact-sheets/D13.png` through `D20.png` each combine the input(s), every output attempt, matched basic result and a placeholder for M7’s no-image failure. `contact-sheets/M5.png` through `M12.png` combine the original input, selected standard and all basic attempts. First-batch `../contact-sheets/D1.png` through `D12.png` and `M1.png` through `M4.png` remain available. The same `../cache/log.jsonl` contains all 78 submitted calls and their costs, actual prompts, hashes, settings and retry reasons. All raw provider bytes, unchanged pipeline images, contact sheets, screenshots and validation logs stay outside Git.

## R1–R3 clothes color changer examples (2026-10-06)

Source images are the published ghost mannequin results D14G, D13G and the D1 ghost result, recoloured with the live color-changer pipeline: `gpt-image-2.5-ext` (sunburst, 1K, $0.0085 each, $0.0255 total), the server prompt from `buildRecolorPrompt` (`src/config/recolor.ts`, prints kept), output ratio equal to the source ratio, then `calibrateRecolor` (`src/shared/services/recolor.ts`) with the white background painted back. Saved at the source file's size. Notes are in `pages/clothes-color-changer.json` under `examples.items` in all six languages.

| Case | Source | Target | Note |
| --- | --- | --- | --- |
| R1 | d14-ghost.jpg | swatch photo, measured `#C8A0A0` | Satin sheen and pearl buttons kept; bow loops and highlights redrawn slightly differently. |
| R2 | d13-ghost.jpg | hex `#B5885A` | Buttons, pockets and cuff buttons unchanged; herringbone redrawn coarser and rougher. |
| R3 | d1-ghost.jpg | hex `#9CAF88` | Orange print kept; wrinkles redrawn and the shirt drawn slightly larger in the frame. |

Earlier tests the same day (9 images, $0.0765): sending a 1:1 source at 4:5 changed the outline (overlap 72%), the same ratio kept it (94–100%); the model's colour was 4–15 ΔE off the target (herringbone darkest), about 0.3–0.7 ΔE after calibration; a swatch photo was the closest uncalibrated method (ΔE 2.5). Raw provider files and contact sheets stay outside Git.

## Model library and O1–O4 on-model examples (2026-10-07)

`public/models/<id>.jpg`: 40 preset models made with `gpt-image-2.5-ext` (sunburst, 1K, $0.0085 each; 41 calls, $0.3485 including one plus-size retake), all in a plain white crew-neck t-shirt, light beige straight trousers and white sneakers on seamless light gray, full length, front view. Women and men in their mid-20s, late 30s and mid-50s (four looks each), two plus-size women and two plus-size men in their 30s, and girls and boys aged 4, 7 and 11 (two each), in modest catalog outfits. Saved at 1200 px tall. These are generated people, not photos of real people.

O1–O4 dress published ghost results on library models with the live prompt (`buildOnModelPrompt`, `src/config/onmodel.ts`), 3:4, $0.034 total: O1 D14G on w20-1 (full, front), O2 P3G on m35-2 (head to knee), O3 D1 ghost on g7-1 (full, front), O4 D16 ghost on wp-2 (dress, walking). Notes are in `pages/ai-fashion-model.json` under `examples.items` in all six languages.

Feasibility test the same day ($0.085): blouse, rib-knit dress, oxford shirt, herringbone blazer, printed t-shirt on a child and a leather jacket taken straight from a mannequin photo; details kept, faces matched the reference models, no provider refusals.

## V1–V8 Standard 2K sample garments (2026-11-06)

Owner-authorized, local-only batch based on commit `27dc181`, with a $1.00 hard budget and a $0.90 stop threshold. These originals are AI-generated fictional sample garments, not customers’ products or uploads. There are 8 fixed originals, 8 result attempts and no paid generation retries. The existing catalogue actually contains 104 records (the handoff said 103); all 104 records and their assets are unchanged.

All calls use APIMart `gpt-image-2.5-ext`, version `sunburst`. Originals request 1K, 1:1; results use `startImageEdit(..., 'standard')`, request **2K**, and use the current `buildPrompt('ghost', settings)` and unchanged `processResult()`. No different model, prompt rewriting, retouching, color repair or garment compositing is applied to the results. There are no reference photos.

Settings for every result: `tool=ghost`, `view=front`, `background=white`, `aspectRatio=1:1`, `padding=standard`; `inputType` is listed below. Full originals are 1024×1024 and processed results 2048×2048. Public WebP copies are 1024×1024 at quality 88. Detail crops are 640×640 at quality 90, taken directly from full source/result files; crop coordinates and source dimensions are in `docs/examples/v3/assets.json`. These crops are reframed for comparison and are not a calibrated equal-magnification or fabric-measurement test.

**Actual provider cost: $0.3080** (8 × $0.0085 originals + 8 × $0.0300 Standard results). The handoff’s $0.014 Standard estimate is outdated. Every charged cost below is the returned APIMart `cost`, not an estimate. Full task logs, task IDs, signed URLs, raw provider bytes and images remain uncommitted in `.examples-cache/v3/`; only this summarized receipt is committed.

| Call | Case | Step  | Attempt | Resolution | Actual USD |
| ---- | ---- | ----- | ------- | ---------- | ---------- |
| 1    | V1   | input | 1       | 1K         | $0.0085    |
| 2    | V1   | ghost | 1       | 2K         | $0.0300    |
| 3    | V2   | input | 1       | 1K         | $0.0085    |
| 4    | V2   | ghost | 1       | 2K         | $0.0300    |
| 5    | V3   | input | 1       | 1K         | $0.0085    |
| 6    | V3   | ghost | 1       | 2K         | $0.0300    |
| 7    | V4   | input | 1       | 1K         | $0.0085    |
| 8    | V4   | ghost | 1       | 2K         | $0.0300    |
| 9    | V5   | input | 1       | 1K         | $0.0085    |
| 10   | V5   | ghost | 1       | 2K         | $0.0300    |
| 11   | V6   | input | 1       | 1K         | $0.0085    |
| 12   | V6   | ghost | 1       | 2K         | $0.0300    |
| 13   | V7   | input | 1       | 1K         | $0.0085    |
| 14   | V7   | ghost | 1       | 2K         | $0.0300    |
| 15   | V8   | input | 1       | 1K         | $0.0085    |
| 16   | V8   | ghost | 1       | 2K         | $0.0300    |

A sandbox DNS failure happened before the first provider connection and is recorded separately as `not-sent`, not as a charged image call. V3/V5 result downloads timed out and resumed the same tasks; V4’s duplicate remote download was stopped after raw bytes were saved. Later read-only download retries and a TLS download error are recorded in `.examples-cache/v3/events.jsonl`. None caused another generation attempt. For reliable local recovery, cached, unmodified provider bytes are passed as a data URL into the same `processResult()`; V1–V3 were additionally recomputed and found byte-identical to direct remote processing. All 8 final results pass byte-for-byte reprocessing verification.

### Fixed original prompts

The following are the exact submitted prompts, each used once.

#### V1

A sage green cotton pullover hoodie with hood, two cream drawstrings, kangaroo pocket and ribbed cuffs on a wooden hanger on a plain light wall, front view. An ordinary small clothing seller taking a smartphone photo at home, not a studio catalogue. Natural window light, a plain light wall or pale cloth background, mildly imperfect framing and realistic fabric wrinkles. The entire garment and its support fully visible with room around every edge. No person, no props, no writing, no brands, no watermark. The only decoration is the garment design specified here.

#### V2

A white cotton long-sleeve button-down shirt with pointed collar, six visible white front buttons and one chest pocket, on a white plastic hanger against a white wall, front view. Low contrast white on white. An ordinary small clothing seller taking a smartphone photo at home, not a studio catalogue. Natural window light, a plain light wall or pale cloth background, mildly imperfect framing and realistic fabric wrinkles. The entire garment and its support fully visible with room around every edge. No person, no props, no writing, no brands, no watermark. The only decoration is the garment design specified here.

#### V3

Mid-blue straight-leg jeans with front scoop pockets, a coin pocket, brass waist button, belt loops and slight wash fading, laid flat on pale cotton cloth, front side up. Entire legs visible, photographed from above. An ordinary small clothing seller taking a smartphone photo at home, not a studio catalogue. Natural window light, a plain light wall or pale cloth background, mildly imperfect framing and realistic fabric wrinkles. The entire garment and its support fully visible with room around every edge. No person, no props, no writing, no brands, no watermark. The only decoration is the garment design specified here.

#### V4

An ivory short-sleeve crew-neck cotton T-shirt laid flat on pale gray cloth, photographed from above. A large crisp chest print of exactly three separate shapes: one burnt-orange circle, one navy blue triangle, one mustard yellow rectangle, arranged horizontally. No letters. The print clearly visible. An ordinary small clothing seller taking a smartphone photo at home, not a studio catalogue. Natural window light, a plain light wall or pale cloth background, mildly imperfect framing and realistic fabric wrinkles. The entire garment and its support fully visible with room around every edge. No person, no props, no writing, no brands, no watermark. The only decoration is the garment design specified here.

#### V5

A cream cable-knit wool sweater with crew neck, distinct vertical braided cables and ribbed cuffs and hem, on a gray headless mannequin torso on a narrow metal stand, front view. Knit texture clearly visible. An ordinary small clothing seller taking a smartphone photo at home, not a studio catalogue. Natural window light, a plain light wall or pale cloth background, mildly imperfect framing and realistic fabric wrinkles. The entire garment and its support fully visible with room around every edge. No person, no props, no writing, no brands, no watermark. The only decoration is the garment design specified here.

#### V6

A terracotta linen sleeveless midi dress with V neckline, fabric tie belt and gathered skirt, on a white headless dress form with narrow stand, front view. The entire dress and support visible. An ordinary small clothing seller taking a smartphone photo at home, not a studio catalogue. Natural window light, a plain light wall or pale cloth background, mildly imperfect framing and realistic fabric wrinkles. The entire garment and its support fully visible with room around every edge. No person, no props, no writing, no brands, no watermark. The only decoration is the garment design specified here.

#### V7

A delicate ivory semi-transparent floral lace long-sleeve blouse with scalloped round neckline and scalloped hem, no lining, hanging on a wooden hanger against a light gray wall, front view. The hanger and wall are visible through the fine open lace. A deliberately difficult translucent garment. An ordinary small clothing seller taking a smartphone photo at home, not a studio catalogue. Natural window light, a plain light wall or pale cloth background, mildly imperfect framing and realistic fabric wrinkles. The entire garment and its support fully visible with room around every edge. No person, no props, no writing, no brands, no watermark. The only decoration is the garment design specified here.

#### V8

A burgundy knee-length accordion-pleated skirt with plain waistband, laid flat on pale cotton cloth, front side up, photographed directly from above. Uneven natural folds and fine pleats clearly visible. An ordinary small clothing seller taking a smartphone photo at home, not a studio catalogue. Natural window light, a plain light wall or pale cloth background, mildly imperfect framing and realistic fabric wrinkles. The entire garment and its support fully visible with room around every edge. No person, no props, no writing, no brands, no watermark. The only decoration is the garment design specified here.

### Exact result prompts and settings

#### V1, V2, V7

```json
{
  "inputType": "hanger",
  "view": "front",
  "background": "white",
  "aspectRatio": "1:1",
  "padding": "standard",
  "shadow": false
}
```

```text
Turn the first image into a professional e-commerce ghost mannequin (invisible mannequin) product photo of the same garment. Keep the garment identical to the photo: the same cut, length, fit, color, fabric, texture, print, stitching, buttons, zips, pockets and proportions. Do not add, remove, move or redesign any detail. Preserve the original silhouette and ease instead of making the waist more fitted. For details visible in the requested view, count the visible fasteners and preserve that count; keep the exact outline of every pocket and the length of every zipper relative to its surrounding panel. Keep fine stripe spacing and embroidery geometry rather than regularising them. Treat prints and embroidery as fixed artwork: count the visible shapes, flower petals and leaves in the actual reference image and preserve those counts and their arrangement, even when the motif is unusual. Do not simplify decorations into a more conventional design. Apart from what the photos show, the garment is a blank, unbranded piece: every other part of it is plain, unmarked fabric. Show the garment as if worn by an invisible body, with natural 3D volume and soft, natural folds. Remove the hanger and its hook completely and give the shoulders a natural rounded shape. Front view, facing the camera straight on, both sides symmetrical. The neck opening shows the inside of the back neck exactly as the photo shows it, with the same fabric, seams and anything sewn there; any part of it the photo does not show is the same fabric and color, smooth and plain. The whole garment, including both sleeves and the hem, fits inside the frame with clear empty space on every side, centered. Place it on a seamless plain pure white background, with no floor, no backdrop edge and no gradient, with no shadow. No mannequin, no hanger, no stand, no people, no props, no watermark. Bright, even studio lighting, sharp focus, true-to-life color.
```

#### V3, V4, V8

```json
{
  "inputType": "flatlay",
  "view": "front",
  "background": "white",
  "aspectRatio": "1:1",
  "padding": "standard",
  "shadow": false
}
```

```text
Turn the first image into a professional e-commerce ghost mannequin (invisible mannequin) product photo of the same garment. Keep the garment identical to the photo: the same cut, length, fit, color, fabric, texture, print, stitching, buttons, zips, pockets and proportions. Do not add, remove, move or redesign any detail. Preserve the original silhouette and ease instead of making the waist more fitted. For details visible in the requested view, count the visible fasteners and preserve that count; keep the exact outline of every pocket and the length of every zipper relative to its surrounding panel. Keep fine stripe spacing and embroidery geometry rather than regularising them. Treat prints and embroidery as fixed artwork: count the visible shapes, flower petals and leaves in the actual reference image and preserve those counts and their arrangement, even when the motif is unusual. Do not simplify decorations into a more conventional design. Apart from what the photos show, the garment is a blank, unbranded piece: every other part of it is plain, unmarked fabric. Show the garment as if worn by an invisible body, with natural 3D volume and soft, natural folds. The garment is photographed lying flat; give it a natural 3D shape as if it were worn, keeping its outline and details. Front view, facing the camera straight on, both sides symmetrical. The neck opening shows the inside of the back neck exactly as the photo shows it, with the same fabric, seams and anything sewn there; any part of it the photo does not show is the same fabric and color, smooth and plain. The whole garment, including both sleeves and the hem, fits inside the frame with clear empty space on every side, centered. Place it on a seamless plain pure white background, with no floor, no backdrop edge and no gradient, with no shadow. No mannequin, no hanger, no stand, no people, no props, no watermark. Bright, even studio lighting, sharp focus, true-to-life color.
```

#### V5, V6

```json
{
  "inputType": "mannequin",
  "view": "front",
  "background": "white",
  "aspectRatio": "1:1",
  "padding": "standard",
  "shadow": false
}
```

```text
Turn the first image into a professional e-commerce ghost mannequin (invisible mannequin) product photo of the same garment. Keep the garment identical to the photo: the same cut, length, fit, color, fabric, texture, print, stitching, buttons, zips, pockets and proportions. Do not add, remove, move or redesign any detail. Preserve the original silhouette and ease instead of making the waist more fitted. For details visible in the requested view, count the visible fasteners and preserve that count; keep the exact outline of every pocket and the length of every zipper relative to its surrounding panel. Keep fine stripe spacing and embroidery geometry rather than regularising them. Treat prints and embroidery as fixed artwork: count the visible shapes, flower petals and leaves in the actual reference image and preserve those counts and their arrangement, even when the motif is unusual. Do not simplify decorations into a more conventional design. Apart from what the photos show, the garment is a blank, unbranded piece: every other part of it is plain, unmarked fabric. Show the garment as if worn by an invisible body, with natural 3D volume and soft, natural folds. Remove the mannequin completely, including its neck, shoulders, arms and stand. Front view, facing the camera straight on, both sides symmetrical. Where the mannequin was, the neck opening shows only the inside of the same garment: the back panel of the same fabric and color, as smooth and plain as the outside, without any seams, tape or details. The whole garment, including both sleeves and the hem, fits inside the frame with clear empty space on every side, centered. Place it on a seamless plain pure white background, with no floor, no backdrop edge and no gradient, with no shadow. No mannequin, no hanger, no stand, no people, no props, no watermark. Bright, even studio lighting, sharp focus, true-to-life color.
```

### Selection and visible differences

All selected results are attempt 1 of 1. No rejected image-generation attempt is hidden. Each note below is rendered in en/zh/es/pt/vi/ja; the lace case is explicitly flagged as a difficult case.

| Case | Input     | Original → result                                                       | Difference note (English)                                                                                                                                                                                                                                                                                                                                                                      |
| ---- | --------- | ----------------------------------------------------------------------- | ---------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| V1   | hanger    | `public/examples/v3/v1-input.webp` → `public/examples/v3/v1-ghost.webp` | The hanger is removed. The hood opening is wider and its inner folds are reconstructed. Drawstring knots look larger; pocket shape, cuffs and creases shift. The green looks slightly brighter and the fabric texture softer. No readable label or lettering is visible in either image.                                                                                                       |
| V2   | hanger    | `public/examples/v3/v2-input.webp` → `public/examples/v3/v2-ghost.webp` | The white hanger is removed and the shirt looks cooler and brighter. The collar is more open; the blank inner-neck patch changes size. The chest pocket, hem curve and sleeve creases shift. Six visible front buttons remain, but their spacing changes. Fine weave fidelity cannot be confirmed from these images.                                                                           |
| V3   | flatlay   | `public/examples/v3/v3-input.webp` → `public/examples/v3/v3-ghost.webp` | The jeans become narrower and more upright, especially at the hips and lower legs. The waistband opening is reconstructed; pocket curves, belt loops, stitching and faded areas shift. The brass button looks simpler and the denim grain changes. No readable branding is visible, so label fidelity cannot be assessed.                                                                      |
| V4   | flatlay   | `public/examples/v3/v4-input.webp` → `public/examples/v3/v4-ghost.webp` | The three shapes remain in the same left-to-right order, but their spacing, proportions and position on the chest shift; the rectangle edge bends slightly. The print looks more saturated. The collar opening is reconstructed, the body narrows, and sleeves, hem and wrinkles change. Fabric texture is smoother; there is no lettering to assess.                                          |
| V5   | mannequin | `public/examples/v3/v5-input.webp` → `public/examples/v3/v5-ghost.webp` | The mannequin and stand are removed. The cable pattern is recognizable, but braid shapes, stitch spacing, sleeve volume and gathers above the hem change. The cream appears brighter and the knit more pronounced. The hidden inner collar is reconstructed without a visible label; those unseen details cannot be verified against the original.                                             |
| V6   | mannequin | `public/examples/v3/v6-input.webp` → `public/examples/v3/v6-ghost.webp` | The dress form and stand are removed. Fabric is invented across the previously hidden back neckline, and the V-neck outline changes. The tie loops and ends, waist gathers and hem curve shift. The terracotta looks brighter and more orange; the linen texture is re-rendered. No original neck label is visible, so its absence in the result cannot be verified.                           |
| V7   | hanger    | `public/examples/v3/v7-input.webp` → `public/examples/v3/v7-ghost.webp` | Difficult case: the hanger is removed, but floral repeats, mesh openings and scalloped edges are redrawn. The neckline, sleeves, waist and folds change. The ivory is brighter and parts of the lace look denser; the different backgrounds prevent a reliable opacity comparison. Do not use this result as an exact reference for lace pattern or transparency. No label or text is visible. |
| V8   | flatlay   | `public/examples/v3/v8-input.webp` → `public/examples/v3/v8-ghost.webp` | The flat waistband becomes an open, rounded waist. Pleat spacing and direction are regularized, several broad folds disappear, and the skirt outline and hem change. The burgundy looks deeper and the fabric highlights and texture shift. The inner waistband is reconstructed; hidden labels or fastenings cannot be checked from this original.                                            |

Reproduce only offline for review: `node scripts/prepare-examples-v3.cjs publish` and `node --import tsx scripts/verify-examples-v3-data.ts`. Paid generation is complete and does not need to be run again. Budget/unknown-cost gates are tested in `tests/examples-v3-budget.test.ts`.
