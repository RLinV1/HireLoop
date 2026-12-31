# "Have you worked here before?" in plain words (2026-12-31)

- Raymond found Answer No and Leave It for Me confusing. My Profile now asks the form's own question, with **No** and **Ask Me Each Time**. Picking No makes HireLoop answer No.
- The stored key and values did not change: `workday_never_worked_here` is `yes` for No and `no` for Ask Me Each Time. So extensions already installed read it as before, and no saved answer changes meaning.
- A No saved before 2026-12-31 shows as Ask Me Each Time, because it always meant "leave it blank". Those users pick No once.
