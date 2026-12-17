# Chat · Handoff · Path Rule (LIFETIME)

**Owner order (2026-12-18):** Har naya / purana agent yeh samjhe — **ek chat mein sab** vs **alag chats**, aur **kaam kahan tak hua** kaise pata chale.

> Chat history account / naye agent pe transfer **nahi** hoti. Path = **repo docs + git branches**, chat nahi.

---

## 1) Ek chat vs alag chat — kab kya

| Mode | Kab use | Law |
|------|---------|-----|
| **Same chat + “NEXT”** | Wahi backlog continue (P0 → P1…), context garam | OK — **ek isolated task** phir next. Sab bugs ek hi message mein mix **mat** |
| **Nayi chat / naya agent** | Context bhari · alag surface (Master vs Coffee vs Selia) · Owner fresh start | OK — pehle **boot files** padho (neeche) |
| **Kabhi mat** | Nayi chat mein “mujhe yaad hai purani chat se” assume | **Banned** — docs/git padho |

**Default Owner preference:** Playbook / “NEXT” = **isi chat mein** sequential fixes.  
**Alag chat tab** jab Owner bole `nayi chat` / naya agent / ya surface bilkul alag ho.

Har fix phir bhi: **ek task · ek branch · ek focused commit** (playbook). Ek chat ≠ ek mega commit.

---

## 2) Path — kaam kahan tak hua (source of truth)

Naya agent / nayi chat **yeh order** padhe (code se PEHLE):

| # | File | Kya milta hai |
|---|------|----------------|
| 0 | `docs/SOUQ_LOOK_UI_OLD_FILES_READ_FIRST.md` | Look · UI · old files lock |
| 1 | **`docs/SOUQ_EXECUTION_LOG.md`** | Session log · commit hashes · **NEXT task** |
| 2 | **`docs/SOUQ_BACKLOG.md`** | P0/P1… status (DONE / PARTIAL / open) |
| 3 | `docs/SOUQ_DIRTY_TREE_CLASSIFICATION.md` | Dirty WIP clusters (agar relevant) |
| 4 | `docs/SOUQ_AUDIT.md` | Platform inventory |
| 5 | `docs/47-…handoff-next.md` | Sirf Souq Default section work |
| 6 | Git | `git branch -vv` · `git log` · remote `souq` |

**Owner paste (nayi chat):**  
`Pehle SOUQ_LOOK_UI_OLD_FILES_READ_FIRST + SOUQ_EXECUTION_LOG + SOUQ_BACKLOG padho. Wahi se NEXT task lo. Old look mat chhedo. Deploy sirf jab main bolun.`

---

## 3) Har task / session end — agent duty (path update)

Jab koi task complete / partial / blocked:

1. Update **`SOUQ_EXECUTION_LOG.md`** — Task ID · branch · commit hash · tests · blockers · **exact NEXT**  
2. Update **`SOUQ_BACKLOG.md`** — status cell  
3. Commit+push docs jab Owner ne push allow kiya ho (playbook session “G”)  
4. User ko short: **Ho gaya** / **Baqi** + Task ID  

Is ke baghair nayi chat **andha** hai — history nahi aati.

---

## 4) Abhi path snapshot (update jab status badle)

| Item | Value (2026-12-18) |
|------|---------------------|
| Docs branch | `docs/souq-phase0-audit` |
| Discount slice | `fix/product-discount-types` · `5a330a4` / `dca98c5` — **PARTIAL** (editor/API persist dirty-mixed) |
| Dirty WIP | ~470 files — classify doc dekho · `git add .` banned |
| **LIVE NEXT** | P0-08 persist extract **ya** P0-03 categories browser QA **ya** P0-02 coffee OTP test |
| Deploy | Owner ask only |

Exact NEXT hamesha **`SOUQ_EXECUTION_LOG.md`** ke end wali line se lo (yeh table stale ho sakti hai).

---

## 5) Status line

Touch handoff / NEXT / nayi chat → end **Ho gaya** / **Baqi** + confirm: log + backlog updated.
