# Ask Koda Dress Up — build and test plan

**First milestone.** A new learner with zero coins meets a fully dressed Koda, tries on a cap in a 3D room, and leaves without spending anything. With enough coins, the learner can confirm the purchase once and see the cap on Koda in Ask Koda and Home after restarting.

Use the existing shop, inventory and server purchase service. Start with Cozy Room and one cap. Prove the full journey before adding more art. Phase 1 uses the existing Shop and Home screens. The new room and admin editor follow in later phases.

## 1. Define the catalog and starter outfit

- [x] Extend the shop rule in `src/lib/shop.ts` and server validation. Keep the five wearable slots. Add a companion kind separate from the profile picture kind `avatar`. Use stable IDs, supported model/style keys, color, English and Khmer names, collection, order, status, access and coin price.
- [x] Store a versioned starter selection by item ID. Require a compatible free character, top, pants and shoes. Allow empty hat and glasses. Ship a built-in Bear outfit for missing settings and first offline launch.
- [x] Separate starter selection from pricing. Grant starter IDs once per learner on the server without a purchase or spending history. Allow free items to be claimed once. Preserve grants if prices or defaults change. On first sync reconcile the local fallback with the server starter without overwriting explicit choices.
- [x] Centralize eligibility for preview, wear, reset and purchase. Update `wearItem`, `wornItem`, My Items and companion selection to recognize grants and purchases. Reset restores that learner's starter. Archive sold IDs while retaining their render data for owners.
- [x] Preserve existing outfits and purchases. Grandfather previously free companion choices for existing learners when introducing paid characters. Keep the starter available when the shop is disabled.

**Pass when** two devices initializing the same learner produce one starter grant and zero debits. Changing defaults affects only future learners. Invalid or incompatible starter selections cannot be published.

### Phase 1 configuration

The shop rule accepts an optional `starter` object. This example references four items in the same shop rule. The array order controls display order. Use `wardrobeCollection` to group related items.

```json
{
  "starter": {
    "version": 2,
    "slots": {
      "companion": "classic-bear",
      "top": "classic-shirt",
      "pants": "classic-pants",
      "shoes": "classic-shoes"
    }
  }
}
```

Each referenced item must match its slot, have `access: "free"`, cost zero, and be visible to every age. The built-in outfit is used when the starter is omitted. Only listed companion models require an unlock. Learners created before this feature retain access to every original model.

The server saves a snapshot when the learner is created. On sign-in, `POST /shop/starter` with `learnerId` initializes the server-owned coin record. Repeated calls return the existing record. Starter and free items count toward inventory without appearing in paid purchases or coin history. The free claim uses `/shop/buy` with `expectedPrice: 0`. An old price is rejected before charging. In Home, open Dress Up and select Restore starter outfit to restore the saved look.

## 2. Build a working 3D try-on with one item

- [x] Extend `src/components/shop/DressingRoom.tsx` and `OutfitPreview.tsx`. Start with a lit platform, floor, soft contact shadow and cozy room props. Keep Koda's full body visible while rotating. Reuse the existing actor and wardrobe renderer.
- [x] Keep a temporary outfit separate from saved equipment. Tapping a card replaces only that slot. Support mixing several items, drag to rotate, a rotate button and Undo Preview. Discard previews on exit or learner switch.
- [x] Render a matching full-body 2D view with `KodaFullBody` during loading and when WebGL fails. Respect reduced motion. Use the same item style and color data for thumbnails, preview and saved appearance.
- [x] Check every supported character rig for clipping and missing clothing. Exclude unsupported combinations before sale.

**Pass when** trying on a cap, rotating and leaving changes neither coins nor saved equipment. A screenshot comparison shows the same cap in 3D and fallback.

**Phase 2 verification.** The Shop → Try on outfits preview uses the current catalog and the learner’s inventory. A new default shop includes the Sky cap at 150 coins. Existing custom catalogs remain unchanged. The room test checks the eight GLBs at eight angles with a full outfit. Chrome checks used emulated viewports at 360×640, 390×844 and 1024×768, including a forced WebGL context loss. Physical touch-device testing remains part of Phase 5.

## 3. Connect the child interface and checkout

**Shop design.** The dressing room uses the same Three.js viewer as the Reading Room. Tap the clothes rail, hat display or shoe shelf to open that category beside Koda. Keep a 2D category picker, prices, balance and explicit confirmation accessible without walking through the room. Use the same controls with the full-body fallback when 3D is unavailable.

- [x] Open one Dress Up screen from Ask Koda, Home wardrobe and Shop. Return to the original screen on close. Keep unrelated rewards and furniture outside this view.
- [x] On phones reserve 44–47% of the space below the header for the room, keeping the item controls and confirmation visible on short screens. On larger screens place the room beside the catalog. Keep the balance and current action visible. Include My Items, Shop, category filters and labeled cards in English and Khmer.
- [x] Show Wearing, Wear, Remove, Try On or the coin price. Keep free preview available when coins are short. Show the exact amount still needed. Make the starter restore action distinct from Undo Preview.
- [x] Confirm one selected item at a time with its name, cost and remaining balance. Explicitly show which other pieces are previews. Disable repeat taps. Use `buyItem` and `server/app/services/shop.py`. Validate the expected price on the server and require fresh confirmation after a price change.
- [x] Equip only the confirmed item after server success. Celebrate once. On timeout refresh ownership before retrying. Offline, allow cached try-on and owned equipment, with purchases disabled. Keep all character selectors, including onboarding and Home, consistent with ownership.

**Pass when** a 150-coin cap bought from 200 coins leaves 50. A second previewed item stays unowned and disappears on exit. Reopening Ask Koda and Home shows the cap.

**Phase 3 verification.** The floating companion opens Play → Dress up. Home’s wardrobe opens My Items. Shop → Try on outfits opens the catalog. The room pauses the underlying Home scene. Chrome checks used sample inventory in English and Khmer. The displays select hats, tops, pants, glasses, shoes and companions. Automated tests cover buying a 150-coin cap from a 200-coin balance, removing it, changing learners, price changes, lost responses and repeat taps. Physical devices and live cross-device checkout remain in Phase 5.

## 4. Give admins control in Shop Studio

- [x] Extend `src/components/account/shopAdmin/WardrobeStudio.tsx` with Items, Default Appearance and Collections. Reuse admin tables, shared loading buttons and the child preview renderer.
- [x] Support create, duplicate, edit, reorder, hide and archive. Preview supported styles on each companion. Filter by access, slot and status. Select the active room from installed themes, initially Cozy Room.
- [x] Validate permissions and configuration on the server. Reject duplicate IDs, invalid prices, unknown assets and changes that break the starter. Require replacement before retiring a current default. Keep existing published settings on save failure.
- [x] Add more collections and room themes after the first journey passes. New models or clothing shapes require compatible assets and renderer tests.

**Pass when** an admin can publish a new starter and a paid cap without a deployment. A child cannot edit the catalog. An archived cap remains wearable by its owner and unavailable to new buyers.

### Phase 4 verification

In Shop Studio → Wardrobe, create bilingual collections and assign items through Items. Choose a supported character or clothing style, preview it, set the access and status, and publish. The order arrows save immediately. Duplicate creates a hidden clothing draft. Each character model has one listing.

In Default appearance, mix built-in pieces with visible all-age free items. Publish a replacement before hiding, archiving or charging for a starter piece. New learners receive the saved starter. Changing between Cozy Room and Forest Room updates the shared dressing room for everyone.

Local verification covered an admin publishing a mixed starter and paid cap, a rejected child write, a failed save, collection visibility, and an archived cap that stayed wearable. Checked the Forest Room preview in Chrome in English and Khmer. Physical devices and cross-device release checks remain in Phase 5.

## 5. Verify before release

Write the relevant automated tests alongside each step. Use isolated learners and test coins.

| Test | Action | Required result |
|---|---|---|
| New learner | Start with zero coins, online and offline | Complete free outfit, no purchase prompt |
| Returning learner | Upgrade with an existing character and purchases | Appearance and inventory retained |
| Money boundary | Try a 150-coin cap with 149, 150 and 200 coins | Short by 1, then balances of 0 and 50 in separate cases |
| Race | Double tap or buy the same cap from two devices | One debit and one ownership record |
| Catalog change | Hide or reprice after confirmation screen opens | No stale charge, refresh offer |
| Lost response | Disconnect after server commit and reconnect | Ownership recovered, no duplicate charge |
| Preview isolation | Try two items, buy one, switch learners | Only the purchased item persists for the buyer |
| Admin defaults | Publish a new starter, then reset old and new learners | Each gets their original starter |
| Rendering | Rotate each character, disable WebGL, enable reduced motion | Usable preview and controls in each mode |
| Layout | Check 360×640 phone, tablet and desktop in both languages | No clipped labels, blocked buttons or gesture conflicts |

Run the focused frontend suite from the repository root. Include new Dress Up tests in the shop folder. Extend server coverage in `server/tests/test_shop_buy.py` and add starter grant tests.

```sh
npm test -- src/lib/dressUp.test.ts src/lib/shop.test.ts src/lib/shopAdmin.test.ts src/lib/companionProfile.test.ts src/components/onboarding/FirstMeeting.test.tsx src/components/shop/ src/world/home/kodaHomePage.test.tsx --maxWorkers=2
npm run lint
make lint-api
make test-api
npm run build
```

The API checks use Docker Compose. Run the manual matrix on a real touch device and a desktop browser. Record screenshots for default, preview, confirmation, owned, insufficient coins and fallback. Verify one purchase in server history and on a second device.

### Phase 5 local results

[Report and screenshots](../../../output/phase5/README.md). The 138 focused frontend tests, 26 shop API tests, API lint, worker type check and production build passed. The full API run had 1,622 passes, 39 skips and four notification failures. Those four passed in isolation with the console driver. Two type errors in the separate Khmer Studio preview keep the repository lint check open. Physical touch and two-device verification remain before rollout.

## 6. Roll out safely

- [ ] Release backward-compatible catalog reads and grant handling first. Test on a staging copy of an older catalog.
- [ ] Enable the Dress Up entry points for test learners, then expand after the matrix passes. Keep paid companions off until all supported selectors enforce eligibility.
- [ ] If spending or appearance regresses, disable new sales and entry points while preserving balances, grants, purchases and the existing wardrobe.

### Local rollout controls

Use Shop Studio → Settings → Dress Up access. Existing catalogs keep their previous behavior until an operator saves changes. Before a pilot, disable paid characters, turn on Test accounts only, add the learner IDs and save. The saved list contains SHA-256 digests of up to 100 IDs. Clear the list and re-enter the remaining IDs to remove a tester. An empty list in test mode blocks everyone.

Maintenance mode closes the dressing room and blocks all new dress-up claims and purchases. Turning off coin purchases alone leaves free claims available. These switches leave other shop categories, owned outfits and balances intact. New learners outside the rollout receive the built-in starter. The server enforces eligibility at checkout even when a client has stale settings. Deployment is handled separately.
