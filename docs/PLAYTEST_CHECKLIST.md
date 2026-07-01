# AICraft Playtest Checklist

Use this checklist for manual milestone smoke tests after automated tests pass.

## Playable World Foundation

- [ ] Start the app in browser or Electron dev mode.
- [ ] Confirm terrain shows textured grass, dirt, stone, wood, leaves, planks,
  and crafting table blocks when present.
- [ ] Move through several chunks and confirm hills, exposed stone, and trees are
  visible.
- [ ] Confirm the spawn area has a broad walkable plain with slight slopes.
- [ ] Confirm Space jumps instead of flying upward.
- [ ] Walk off a ledge or cliff and confirm the player falls.
- [ ] Confirm holding Space while airborne does not keep climbing.
- [ ] Mine grass, dirt, stone, and wood.
- [ ] Confirm mined blocks increase the matching hotbar inventory count.
- [ ] Select several hotbar slots with number keys and mouse clicks.
- [ ] Place blocks from inventory and confirm counts decrease.
- [ ] Craft logs into planks.
- [ ] Craft planks into a crafting table.
- [ ] Place a crafting table block.
- [ ] Confirm ambient audio starts after the first canvas interaction.
- [ ] Confirm mining, placing, and crafting play short interaction sounds.
- [ ] Confirm mute and volume controls affect audio.
- [ ] Confirm the debug toggle hides and shows the AI panel.
- [ ] Confirm pause stops camera movement.
- [ ] Move away from edited chunks and return to confirm edits still reload from
  the in-memory `WorldStore`.

## Gameplay Interaction Upgrade

- [ ] Press `E` and confirm the 2x2 inventory crafting dialog opens and closes.
- [ ] Confirm movement and mouse-look are gated while the crafting dialog is
  open.
- [ ] Craft logs into planks, planks into sticks, and planks into a crafting
  table from the 2x2 dialog.
- [ ] Place a crafting table, right-click it, and confirm the 3x3 crafting UI
  opens instead of placing another block.
- [ ] Craft an axe, pickaxe, and sword from stone and sticks in the 3x3 UI.
- [ ] Mine wood or leaves with an axe in inventory and confirm the gathered
  count increases by two.
- [ ] Mine stone with a pickaxe in inventory and confirm the gathered count
  increases by two.
- [ ] Confirm the hotbar appears as compact in-game boxes and remains readable
  at narrow and wide window sizes.
- [ ] Watch the sky and lighting long enough to confirm the sun moves through a
  visible 20 minute day and 20 minute night cycle.
