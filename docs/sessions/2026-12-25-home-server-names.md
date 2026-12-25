# Plain http for single-word home server names

Issue #357. All apps and the extension now take `http://nas:3000` or a Docker
name like `http://hireloop:3000`, by one rule: a single word with a letter in
it. `http://134744072` and `http://0x08080808` are both 8.8.8.8, so numbers
stay refused.

iPhone: App Transport Security counts single-word names as local, but not
`.lan` ones, so `.lan` stays refused there.

Left: not tried against a real server with such a name.
