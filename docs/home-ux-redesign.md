# Home Screen & Navigation UX Redesign — Design Spec

> **Status:** Draft — awaiting approval before implementation  
> **Scope:** 8 changes across home, profile, navigation, and new screens

---

## 1. Social Feed Preview — Premium Gate

**Current:** The hero card ("Social feed preview") at the top of `home.tsx` (lines 459–485) is shown to ALL users, with an "Open Community" button linking to `/community`.

**Change:** Only render the hero card when `gamificationProfile?.isPremium === true`. For free users, replace it with a teaser that routes to `/paywall?source=social-feed`.

**Files:** `app/home.tsx`

**Approach:**

```tsx
if (gamificationProfile?.isPremium) {
  // Render existing hero card as-is
} else {
  // Render a lighter CTA card: "Unlock the social feed — see how others practice"
  // onPress → router.push({ pathname: "/paywall", params: { source: "social-feed" } })
}
```

---

## 2. Daily Insight — Fix Dark Rectangle

**Current:** `InsightCardCompact` (in `components/InsightCard.tsx`, line 97) uses a `LinearGradient` with colors `[Colors.palette.indigo + "18", Colors.palette.glassSurface]`. The gradient has no explicit `backgroundColor` fallback on the outer container. On some devices/states, the gradient may not render before the card is visible, leaving a raw dark frame from `compactCard.borderColor: glassBorderStrong` + `shadowColor: indigo` against the cosmic gradient background.

**Change:** Add a `backgroundColor: Colors.palette.glassSurface` to the `compactCard` style so there is always a light base behind the gradient, eliminating any flash of dark content.

**Files:** `components/InsightCard.tsx` (style `compactCard`, line ~173)

---

## 3. "Join the Social Feed" Card — Premium Gate

**Current:** The `QUICK_NAV_CARDS` array (line 71) always includes all 3 cards. The first card ("Join the social feed") links to `/community` for everyone.

**Change:** Filter the `QUICK_NAV_CARDS` list at render time. Remove the "community-link" card for non-premium users.

**Files:** `app/home.tsx`

**Approach:**

```tsx
const socialBoosters = gamificationProfile?.isPremium
  ? QUICK_NAV_CARDS
  : QUICK_NAV_CARDS.filter((c) => c.id !== "community-link");
```

---

## 4. Consolidate "Growth Loop" + "Track Profile" Cards

**Current:** Two of the three quick nav cards occupy space redundantly:

- "Continue your growth loop" → `/history`
- "Track your profile" → `/profile`

Both are visible alongside the header buttons that already provide `/history` and `/profile` navigation.

**Change:** Merge them into a single card:

- **Title:** "Your progress"
- **Subtitle:** "Review history and track your profile growth"
- **Button:** "View Progress"
- **Route:** `/profile` (profile already shows history link)
- **Icon:** `trending-up`

The new list will have at most 2 cards (community for premium, progress for everyone).

**Files:** `app/home.tsx` — `QUICK_NAV_CARDS` array (line 71)

---

## 5. Community Pulse — Separate Route

**Current:** "Community pulse" is an inline section on the home page (lines 555–579) showing 3 hardcoded `SocialFeedCard` items from `SOCIAL_PEEK`.

**Problem:** App uses **Stack navigation** (Expo Router), not tab navigation. There is no tab bar to add a tab to.

**Change:**

1. Create a new screen `app/community-pulse.tsx` that displays the community pulse feed.
2. Add a header icon button in the `home.tsx` header row that links to `/community-pulse`.
3. Remove the inline community pulse section from the home page.
4. Add the route to `_layout.tsx`.

**Files:**

- `app/community-pulse.tsx` (new)
- `app/home.tsx` (remove inline section, add header button)
- `app/_layout.tsx` (register route)

**Header button placement:** Add a `Feather name="radio"` icon in the `headerBtns` row (next to existing home/clock/users/user icons).

---

## 6. Communication Score — Move to Profile Only

**Current:** `StatsCard` appears on the home page (line 609: `{statsLoaded && stats ? <StatsCard ... /> : null}`) AND on `profile.tsx` (which already shows overall score ring + 5-category breakdown).

**Change:** Remove `StatsCard` from the home page. The profile already has a complete communication score section.

**Files:** `app/home.tsx` — remove the `{statsLoaded && stats ? ...}` block (line ~609) and any related fetching if it becomes dead code.

**Note:** Also remove the `stats`/`statsLoaded` state + fetch calls if they're only used by `StatsCard` on home. Need to verify whether `stats` is used elsewhere in home.tsx.

---

## 7. Add Privacy Policy & FAQ Page

**Current:** No privacy policy or FAQ screen exists in the app.

**Change:** Create a new screen `app/legal.tsx` with two sections:

1. **Privacy Policy** — static text or link to hosted policy
2. **FAQ** — accordion-style questions and answers

**Access point:** Add a link in the **profile page** ("Privacy & FAQ" row in the quick links section).

**Files:**

- `app/legal.tsx` (new)
- `app/profile.tsx` (add link row)
- `app/_layout.tsx` (register route)

---

## 8. Add Settings Screen with Accessibility Options

**Current:** No settings screen exists. Profile is the closest thing.

**Change:** Create `app/settings.tsx` with:

- **Accessibility section:**
  - Font size toggle (Default / Large / Extra Large)
  - High contrast mode toggle
  - Reduce motion toggle (disables `Animated` entrance animations)
- **About section:**
  - Link to Privacy & FAQ (the legal page from #7)
  - App version display

**Access point:** Add a settings gear icon in the **home header** (or profile page).

**Files:**

- `app/settings.tsx` (new)
- `app/home.tsx` or `app/profile.tsx` (add gear icon link)
- `app/_layout.tsx` (register route)

---

## Implementation Order

| # | Change | Complexity | Dependencies |
| --- | --- | --- | --- |
| 2 | Fix dark rectangle | Trivial | None |
| 6 | Remove StatsCard from home | Simple | None |
| 4 | Consolidate nav cards | Simple | None |
| 3 | Premium-gate "Join social feed" | Simple | #4 |
| 1 | Premium-gate hero card | Medium | None |
| 5 | Community Pulse → separate route | Medium | None |
| 7 | Privacy & FAQ page | Medium | None |
| 8 | Settings screen | Medium | #7 |

---

## Questions for Review

1. **Change #4:** Merging the two cards into one "Your progress" card — or would you prefer to just delete one and keep the other as-is?
2. **Change #5:** For the community pulse route, should it show live API data or keep the current hardcoded sample posts for now?
3. **Change #7:** Do you have existing privacy policy text, or should I use placeholder content?
4. **Change #8:** For the settings gear icon — should it go in the home header bar or on the profile page?
