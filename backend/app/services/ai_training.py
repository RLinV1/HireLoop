COMPANIES = ("prolific",)

GIGS = (
    r"(?:^|[^a-z])(?:"
    r"ai trainers?"
    r"|(?:ai|ai data quality|android|search|ads|internet) raters?"
    r"|search engine evaluators?"
    r"|ai training data contributors?"
    r"|generative ai associate.*(?:flexible hours|speaking)"
    r")(?:[^a-z]|$)"
)

TASKS = (
    r"(?:^|[^a-z])ai (?:tutor|evaluator|annotator)s?(?:[^a-z]|$)"
    r"|[-–—] *ai training *(?:[-–—(]|$)"
    r"|(?:^|[^a-z])ai[^a-z].*flexible hours"
)

BUILDERS = r"engineer|developer|scientist|manager|designer|architect"
