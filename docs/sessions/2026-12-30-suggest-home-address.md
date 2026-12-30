# 2026-12-30: The home address suggests and fills itself

- **Done:** the Address boxes on My Profile suggest. ZIP is the most specific: a whole ZIP fills City and County, and streets are offered only in that ZIP. City and County narrow the rest the same way. Typing something that doesn't fit searches the whole country, so a move is never blocked.
- **Data:** `backend/data/zips.tsv`, from GeoNames (`backend/scripts/build_zips.py`). One county per ZIP, though a few ZIPs cross a county line.
- **Decided by Raymond:** streets come from the US Census Bureau's lookup, not Google Places (needs a key and billing). It needs a house number and a ZIP or city first. `ADDRESS_LOOKUP=0` turns it off.
- **Limits:** US only. A five-digit ZIP from another country that is also a US one fills the US city; type over it. The Census list can miss new buildings; what is typed still saves. An apartment number is kept, not checked.
- **Unchanged:** the state still comes from the profile's location, so a ZIP in another state does not change it.
- **Left:** try it on the live site after the deploy.
