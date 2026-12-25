# Phone code and box limits

## Why

A saved answer too long for a box's character limit was listed with "Your
saved answer doesn't fit a text box", which did not say how long an answer
the box takes (#283). A form with a separate country code box still got the
whole phone number, code included, in its phone box, so the code went in
twice (#303). A searchable country code list got "+1" typed into its search,
which many such lists don't match (#304). A drafted answer could be longer
than its box's limit and went in whole.

## What changes

- A box whose limit no form of the saved answer fits says the limit: "This box takes at most 4 characters".
- The phone box leaves out the code when a country code box on the same form got it, or when the box is marked `autocomplete="tel-national"`. A box marked `tel-country-code` gets the code.
- A searchable country code list is searched by the country's name first, then the code.
- A phone country saved on the profile (`phone_country`, once the server sends it) is used as is, with nothing to check. Servers without it work as before.
- A drafted answer is cut to its box's limit at a whole sentence, else a whole word.
