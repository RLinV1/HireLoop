## Why

The public company logo route started a read of up to 20 seconds for every cache miss, in the API's default thread pool, with no limit and no sharing between requests for the same domain. A burst of requests could hold every thread that uploads, resume parsing and PDF rendering also need.

## What Changes

- Logo reads run in a pool of their own, 4 at once.
- Requests for one domain share one read.
- Past 32 reads waiting, a miss is answered as unreachable without a read (the old icon is served if there is one) and is asked again on the next request.

## Impact

`backend/app/services/company_logos.py`. No API shape, database or app change.
