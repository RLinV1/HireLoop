## ADDED Requirements

### Requirement: Swipes sent after a relaunch are said
After it sends swipes saved from before the app was killed, the Android app SHALL say how many the server took, as "Sent 2 swipes from before." It SHALL say nothing when it sent none, and SHALL keep a failed swipe's reason instead when that was the last thing to happen.

#### Scenario: Two swipes sent again
- **WHEN** the app was killed with two swipes on their way and is opened again
- **THEN** it sends them and says "Sent 2 swipes from before."

#### Scenario: Nothing to send
- **WHEN** the app is opened again with every swipe already sent
- **THEN** it says nothing
