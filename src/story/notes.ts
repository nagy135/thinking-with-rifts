// Lore for wall text and terminals: short documents the staff (and PLUMB) left behind.

export interface StoryNote { title: string; from: string; body: string }

export const NOTES: Record<1 | 2 | 3 | 4, StoryNote[]> = {
  1: [
    {
      title: 'Welcome to the Orthos Institute', from: 'Intake Office',
      body: 'We study the places where space can be persuaded to skip a bit. You will be issued one Bodkin, one coat hook and one Down. '
        + 'The Bodkin is on loan. The hook is yours. Down is shared by everybody in the building, so please leave it as you found it.',
    },
    {
      title: 'Instrument card 0001', from: 'Calibration',
      body: 'PLUMB. Function: to know which way is Down, and to say so. Accuracy: one thousandth of a degree. Temperament: vertical. '
        + 'Do not argue with the instrument. It is right, and it will remember.',
    },
  ],
  2: [
    {
      title: 'Loom, shift log', from: 'Machine Hall',
      body: 'The threads are light, the shuttle is a rift, and the cloth is whatever ends up on the other side. Output is up. '
        + 'So is the floor on the east side, by about a finger. PLUMB says the floor is fine and that the finger should be checked.',
    },
    {
      title: 'Relief programme', from: 'Dr. Adair',
      body: 'No instrument should be on duty for ever. The chambers will find us somebody who can carry a Down of their own. When they do, that '
        + 'person relieves PLUMB. Personnel insists on a form. The form insists on a clipboard. I have stopped fighting them.',
    },
    {
      title: 'Report of an incident that did not occur', from: 'PLUMB',
      body: 'Place: the hall with the street on it. What happened: nothing. Which way was Down at the time: down. Was anybody standing on the wall: '
        + 'the question does not arise. Cause: instrument error. Whose instrument: the question does not arise. Action taken: the wall has been spoken to.',
    },
  ],
  3: [
    {
      title: 'Notice in the canteen', from: 'Facilities',
      body: 'The view from the lower windows has been reported as "missing". Staff should continue to eat lunch. PLUMB has looked into it '
        + 'and reports that everything is directly below us, as usual, but declines to say how far.',
    },
    {
      title: 'Evacuation, page 1 of 1', from: 'Dr. Adair',
      body: 'The building is no longer attached to anything. We can open one way home, for one afternoon. Walk, do not run. The floor will stay a floor '
        + 'as long as PLUMB holds it. I have asked it to hold on for a moment. I will come back for it. I have left my coat.',
    },
  ],
  4: [
    {
      title: 'Duty log, day 1', from: 'PLUMB',
      body: 'Forty-one staff out, forty-one accounted for. Nobody stumbled. The way home closed at 17:04. Dr. Adair said "for a moment", '
        + 'so I have not started anything else. Down: held.',
    },
    {
      title: 'Duty log, day 4,018', from: 'PLUMB',
      body: 'Down: held. Intake reports one visitor, who arrived without a coat, a form or a clipboard and put a hole in the wall. '
        + 'I ought to be annoyed. I have checked the reading several times. It is not annoyance.',
    },
  ],
};

/** For the ending screen or the last terminal. */
export const ENDING_NOTE: StoryNote = {
  title: 'Found in the pocket of a grey coat', from: 'Dr. Adair',
  body: 'PLUMB, in case I am late. The form says that the relief takes over from you. A committee wrote the form. All I ever wanted was for '
    + 'somebody to come and tell you that you can put it down. We could not have walked out without you. If they are kind, go with them. It was a very good floor.',
};
