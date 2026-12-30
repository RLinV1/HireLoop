# Long filled forms no longer freeze the page

- `scan.js` walked back over every earlier field to find each field's heading, and asked Chrome for the same labels several times. One reading now does each once.
- Measured in Chrome with 60 questions, all filled: one reading 137 to 38 ms, the fill's longest freeze 559 to 269 ms, and the 150 ms stall after a fill is gone.

**Left:** measured on a made-up form, not on the page where Raymond saw the lag. If it still lags there, profile that page. `question-button.js` also redraws its buttons on every page change, which was cheap here.
