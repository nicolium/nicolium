`@bsky.app/expo-guess-language` patch simply removes native language guessing from android build so it doesn't introduce ml kit dependency and just uses a less effective alternative. not upstreamable unless i can find a way to make it configurable.
`@expo/ui` patch fixes swiftui menu positioning in virtualized list. might introduce regressions so i'll open an issue instead of a hackish pr.
`expo-drag-drop-content-view` patch fixes part of the drop view not being clickable. sent a pr.
