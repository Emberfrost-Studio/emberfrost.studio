// The class texts on the home page (approved by the owner, Dec 29, 2026). x: where the picked class stands in its film, % from the left.
const CLASSES = {
  warrior: {
    name: "Warrior", summary: "Fights up close with steel and strength.", x: 24,
    lore: [
      "Most warriors have lost a company. Ninety soldiers go down into the ruins together, and weeks later one of them climbs back out alone.",
      "He won't talk about the others. He asks who is hiring, because he means to go back down."],
    strengths: ["Hits hard with heavy two-handed weapons", "Strikes straight through a raised block", "Runs enemies down and cripples those who flee", "Makes every ally nearby stronger"]
  },
  cultist: {
    name: "Cultist", summary: "Curses enemies and drains the life out of them.", x: 36.5,
    lore: [
      "The old kingdoms dug too deep and woke something. Nobody has seen it, but the cultists can hear it.",
      "It gives them power and takes blood in return, a little more each time."],
    strengths: ["Steals life and mana from enemies", "Weakens them with curses from a distance", "Takes their speed and keeps it", "Turns ethereal, so blades pass through"]
  },
  wizard: {
    name: "Wizard", summary: "Commands fire, frost and arcane magic from afar.", x: 62,
    lore: [
      "Every wizard learns to make fire, and every fire they make goes out. The Ember burned for an age with nothing to feed it, and even the greatest mage cannot say why.",
      "The answer may lie in the libraries of the buried kingdoms, so the wizards went down to look."],
    strengths: ["Heavy damage from far away", "Burns whole groups at once", "Slows enemies and throws them back", "Hides an ally, or themselves, from sight"]
  },
  paladin: {
    name: "Paladin", summary: "A holy knight who fights at the front and heals allies.", x: 76,
    lore: [
      "Every paladin was handed their light by an older knight, who was handed it by another. No one knows who had it first.",
      "Ask a paladin and they will only say that it was given to them. But down in the ruins, when a paladin walks past, some of the dead kneel."],
    strengths: ["Heals and shields allies mid-fight", "Holds the front behind a shield", "Stuns enemies from a distance", "Takes wing in a burst of holy power"]
  }
};
