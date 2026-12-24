# LinkedIn connections import

- Settings > Integrations has an area to drop LinkedIn's `Connections.csv` on,
  or to pick it. Every job, application and company page then names the people
  the applicant knows there, at most 10, newest connection first.
- HireLoop never reads LinkedIn: the applicant downloads the file from their
  own account. An email column is dropped, never stored.
- The rows belong to one applicant. Other users of the server cannot see them,
  and Remove All deletes them. A new import replaces the old one.
- Companies match by the folded name. When a name has letters outside a-z the
  full names must match too.
- Migration `a2f02dd79159` adds the table, with RLS on and no policies. It
  follows `b6e1f0a39c52`.
- Known limits: a name with no Latin letter or digit matches nothing; a file
  that Excel saved again can be refused.
- Not yet tried in a browser with the company pages. The Playwright pass after
  the merges covers it.
