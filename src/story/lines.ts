// The script. Every id here is also a recording: public/voice/<id>.mp3 (render with scripts/voice/render.py).
// The arc, the plants and pay-offs and the chamber table live in docs/STORY.md.
import type { StoryLine } from '../render/contracts';

export interface ScriptLine extends StoryLine {
  /** what the speech synthesiser reads, when that has to differ from the subtitle: respellings, pauses, or [word](/phonemes/) */
  say?: string;
}

const plumb = (text: string, say?: string): ScriptLine => say ? { text, speaker: 'PLUMB', say } : { text, speaker: 'PLUMB' };
const system = (text: string, say?: string): ScriptLine => say ? { text, speaker: 'SYSTEM', say } : { text, speaker: 'SYSTEM' };

/** Chambers of each act in order of play. Decides the loudspeaker treatment of their lines (scripts/voice/render.py). */
export const ACTS: Record<1 | 2 | 3 | 4, string[]> = {
  1: ['l01', 'l02', 'l03', 'l04'],
  2: ['l05', 'l06', 'l07', 'l08', 'l19'],
  3: ['l09', 'l10', 'l20', 'l11', 'l12'],
  4: ['l13', 'l14', 'l15', 'l16', 'l21', 'l17', 'l18'],
};

export const LINES: Record<string, ScriptLine> = {
  // ───────────────────────────── Act I: Intake. Immaculate, proud, everything is in order.
  l01_sys: system('Intake is open. Relief personnel, please proceed. Down is being held for your convenience.'),
  l01_intro: plumb('Good morning. I am PLUMB. I keep Down where it belongs. You may rely on it.', 'Good morning. I am Plumb. I keep Down where it belongs. You may rely on it.'),
  l01_mid: plumb('The cube went in here and came out over there. The distance in between has been excused.'),
  l01_mid2: plumb('Eleven years without a visitor. I kept the lights on. One likes to be found tidy.'),
  /** the first cube lost to the acid */
  l01_lost: plumb('It went further than you wanted. It was only following the numbers.'),
  l01_stuck1: plumb('Bright surfaces accept a rift. Dark ones decline. Neither is being rude.'),
  l01_stuck2: plumb('Three balconies, three heights. The Institute never built a staircase without a reason.'),
  l01_outro: plumb('Correct. You fell in one direction and landed in another, and the floor remained the floor. Everyone did their job.'),

  l02_intro: plumb('This room concerns falling. Falling is Down with enthusiasm. I am broadly in favour.'),
  l02_mid: plumb('The rift keeps your speed and changes your direction. I have complained to the rift.'),
  l02_mid2: plumb('Technically, you fell sideways. I have recorded the fall. The sideways is a clerical error.'),
  /** the slab sinks, and comes back */
  l02_sink: plumb('You have removed the barrier. It was not consulted.'),
  l02_back: plumb('Ah. You would like it back.'),
  l02_stuck1: plumb('You are getting there splendidly. It is the stopping that needs work.'),
  l02_stuck2: plumb('That barrier was in your way earlier. I wonder whether you miss it.'),
  l02_outro: plumb('You landed within a degree of the mark. Half a degree would be perfect, but you looked so pleased.'),

  l03_intro: plumb('That cube has not touched the ground since the staff left. I have stopped asking it to come down.'),
  l03_mid: plumb('It has landed. Eleven years, and it did not even look tired.'),
  l03_mid2: plumb('You took its place up there. I am relieved that you did not stay as long.'),
  /** the first cube is lost */
  l03_lost: plumb('Eleven years. It is fine. There is another one.'),
  l03_stuck1: plumb('That cube does not need to be stopped. It might appreciate a door.'),
  l03_stuck2: plumb('There is another bright plate in here. It is hiding behind the thing you want.'),
  l03_outro: plumb('The air in there is empty now. I shall have to find something else to be proud of.'),

  // The incident. PLUMB declines to have seen it.
  l04_intro: plumb('There is a street on the far wall. It is decorative. Nobody has ever walked on it. Nobody will.'),
  l04_mid: plumb('No. That is a wall. You are standing on a wall. That is not what they are for.'),
  l04_mid2: plumb('That is the ceiling. It is not a spare floor that we keep for special occasions.'),
  l04_stuck1: plumb('I would ask you to notice where you landed. Then I would ask you to forget it.'),
  l04_stuck2: plumb('Aiming at what you want does not appear to help. I say so as a witness, not an accomplice.'),
  /** on arrival, before l04_intro */
  l04_sys: system('Attention. A direction has been reported missing. Please check your pockets.'),
  l04_outro: plumb('Nothing happened in there. I have filed a form that says so. It is a very thorough form.'),

  // ───────────────────────────── Act II: The Loom. Nothing happened. Down is fine. Paperwork, pride, the one instruction.
  l05_sys: system('You are entering the Loom. Please keep loose threads, sleeves and assumptions away from the machinery.'),
  l05_intro: plumb('Down has been checked, and it is fine. Now. This room is about light, which is also fine.'),
  l05_mid: plumb('Light used to travel in straight lines. It was the only colleague I never had to correct.'),
  l05_mid2: plumb('Those beams have been burning since the staff left. Nobody told them to stop, so they have not.'),
  l05_stuck1: plumb('Do look around you now and then. Not everything in here is addressed to the far wall.'),
  l05_stuck2: plumb('Two letters, and one postman. It seems wasteful to make two trips.'),
  l05_outro: plumb('Two replies, through one door, and neither bumped into the other. I was moved. Professionally.'),

  l06_intro: plumb('There is a lens at work in here. It has not had a day off in eleven years. We get on.'),
  l06_mid: plumb('The lens has left its post, and the light is managing. I had expected more fuss.'),
  l06_mid2: plumb('You carried that very carefully. I notice such things. I am holding something myself.'),
  /** the lens is lifted and the walkway goes */
  l06_retract: plumb('The walkway was attached to that. In a manner of speaking.'),
  l06_stuck1: plumb('Everybody here believes that they cannot be replaced. It is usually a question of cover.'),
  l06_stuck2: plumb('The light does not need the lens. It needs to arrive. Those are separate complaints.'),
  l06_outro: plumb('The lens had its holiday, and the work went on without it. I am not sure how I feel about that.'),

  l07_intro: plumb('These are wind lanes. They ask nothing of your feet. In there, Down is suspended. It is not cancelled.'),
  l07_mid: plumb('You are floating. I want to be clear that Down is still there. It is waiting underneath.'),
  l07_mid2: plumb('Forty-one people rode these to work. They hummed. I did not know that I would miss the humming.'),
  /** the stream returned the player to where they boarded */
  l07_back: plumb('Welcome back. Nothing has changed. That was rather the point.'),
  l07_stuck1: plumb('The stream always goes home again. It is a habit that I understand.'),
  l07_stuck2: plumb('While you are travelling, nobody is using the door you left by.'),
  l07_outro: plumb('You changed the station while the train was moving. The timetable has asked to lie down.'),

  l08_intro: plumb('This clock drops a cube to tell the time. The time is always one second. It is very accurate.'),
  l08_mid: plumb('Dr. Adair left me one instruction. Hold this for a moment. So I am holding it.', 'Doctor Adair left me one instruction. Hold this, for a moment. So, I am holding it.'),
  l08_mid2: plumb('You have stopped a fall halfway. It is still a fall. It is only waiting. I know the feeling.'),
  /** the weight lands on its plate */
  l08_land: plumb('There. It has arrived. It was never late.'),
  l08_stuck1: plumb('Everything in here happens in the right order. It is merely over too soon.'),
  l08_stuck2: plumb('A moment can last a great deal longer than anybody intended. I speak from experience.'),
  l08_outro: plumb('That was the longest second I have ever measured. Apart from one.'),

  // l19 to l21 were added late: ids are stable, the order here is the order of play
  l19_intro: plumb('That button is a good deal higher than the ceiling. I was never told why. I did ask.'),
  l19_mid: plumb('The cube is up there now. I heard it arrive. I believe that everybody did.'),
  l19_mid2: plumb('You fell for quite some time in order to go sideways. I no longer ask for a diagram.'),
  /** the player rides up to the button without the cube */
  l19_tray: plumb('You are at the button. It does not want you. It wants the cube.'),
  l19_stuck1: plumb('There is no taller ledge. I looked as well.'),
  l19_stuck2: plumb('Nothing says that a fall has to end when it reaches the floor.'),
  l19_outro: plumb('The relief I was promised would carry a clipboard. You have no clipboard. I have checked twice.'),

  // ───────────────────────────── Act III: Undercroft. Memory. The denial wears thin.
  l09_sys: system('The Undercroft is closed for refurbishment. Refurbishment is closed until further notice.'),
  l09_intro: plumb('Plants got in, somehow. They all grow upwards, so at least they know where Down is.'),
  l09_mid: plumb('You fell eight metres and rose fourteen. I have checked the books. They balance. I dislike it.'),
  l09_mid2: plumb('The staff ate their lunch down here. I supplied the gravity. Nobody remarked on it.'),
  /** on the ledge at fifty metres */
  l09_top: plumb('Fifty metres. You will want to throw that away as well, I suppose.'),
  l09_stuck1: plumb('Some of the wall is still white. The Institute has aged. Its rules have not.'),
  l09_stuck2: plumb('The way up appears to go through the floor. I did not design this. I do rather admire it.'),
  l09_outro: plumb('The ferns have leaned towards you. They do that with anything bright. So I am told.'),

  l10_intro: plumb('The sentries are still on duty. They object to movement, and then to you, in that order.'),
  l10_mid: plumb('I asked that bridge whether it was a wall or a floor today. It said that it depends.'),
  l10_mid2: plumb('Nobody ever came to relieve those sentries, either. One does become abrupt.'),
  l10_stuck1: plumb('That ceiling seems to care where you stand when you ask it for something. How unlike a ceiling.'),
  l10_stuck2: plumb('Those lines on the floor are not decoration. The Institute never once paid for decoration.'),
  l10_outro: plumb('They all left in one afternoon. Forty-one people. I kept the floor level the whole way out.'),

  l20_intro: plumb('Parts of this floor give back whatever you bring to them. The staff adored it. I was not consulted.'),
  l20_mid: plumb('That part is ordinary floor. It gives nothing back. I have always been fondest of it.'),
  l20_mid2: plumb('Through the window. There is a door as well, of course. No. I am told that there is not.'),
  l20_stuck1: plumb('More is not always further. I have seen a great deal of more in here.'),
  l20_stuck2: plumb('Count your landings. The room has already decided how many it would like.'),
  l20_outro: plumb('Dr. Adair used to bounce in here after hours. I kept the count. Four hundred and six.', 'Doctor Adair used to bounce in here after hours. I kept the count. Four hundred and six.'),

  l11_intro: plumb('This generator is cold. It wants a light to start it, and then a reason to carry on.'),
  l11_mid: plumb('It is paying its own bills. I have waited eleven years for a department to do that.'),
  l11_mid2: plumb('Everything it borrowed has been returned. And look. Nobody is holding it. It does not seem to mind.'),
  l11_stuck1: plumb('A pilot light is not there to do the cooking.'),
  l11_stuck2: plumb('The ring goes dark when the pilot does. Somebody else ought to be paying that bill.'),
  l11_outro: plumb('Dr. Adair left a coat on the hook. One does not leave a coat unless one is coming back.', 'Doctor Adair left a coat on the hook. One does not leave a coat, unless one is coming back.'),

  /** a plant for l13_intro: on arrival, before l12_intro */
  l12_sys: system('It has been reported that there is no ground under this building. This report is a duplicate.'),
  l12_intro: plumb('Everything in this room rests on something else. I find that reassuring. Do not look too far down.'),
  l12_mid: plumb('Anything to declare? One lens. Very good. I have waited years to use this stamp.'),
  l12_mid2: plumb('You have put the table on the light. The table was supposed to be the furniture.'),
  l12_stuck1: plumb('Try it once with nothing at stake, and watch what the light does.'),
  l12_stuck2: plumb('The place you need appears to have no floor. That has not always stopped you.'),
  l12_outro: plumb('Dr. Adair went last, and looked back at me. I said, take your time. And they have.', 'Doctor Adair went last, and looked back at me. I said, take your time. And they have.'),

  // ───────────────────────────── Act IV: Unplumbed. The truth, in small pieces.
  l13_sys: system('You are entering the unplumbed area. Down is not provided beyond this point. Please bring your own.', 'You are entering the un-plumbed area. Down is not provided beyond this point. Please bring your own.'),
  l13_intro: plumb('These rooms came loose. They all did, eleven years ago. There is no ground under the Institute.'),
  l13_mid: plumb('I ought to have mentioned it. I kept hoping that it would stop being true.'),
  l13_mid2: plumb('That business with the street on the wall. It did happen. I am withdrawing the form.'),
  l13_stuck1: plumb('You are always dropped towards something. I do not believe that it is the exit.'),
  l13_stuck2: plumb('That rift seems to know where you stood when you made it. I find that rather personal.'),
  l13_outro: plumb('I counted three directions called Down in there. I only ever budgeted for one.'),

  l14_intro: plumb('This room is called Let Go. I did not name it. I would have named it something else.'),
  l14_mid: plumb('That cube believes that Down is over there. I have tried reasoning with it. It is a cube.'),
  l14_mid2: plumb('Eleven years I have held on, and a box manages without me. I am not upset. I am level.'),
  /** a cube is taken off the plate on the ceiling */
  l14_lift: plumb('Ah. It was holding that.'),
  l14_stuck1: plumb('There is no rule that says you must go everywhere the cube goes.'),
  l14_stuck2: plumb('A button does not care which way is up. It only wants to be leaned on. I sympathise.'),
  l14_outro: plumb('Everything in there fell in a different direction, and nothing broke. I should like to sit with that.'),

  l15_intro: plumb('I should tell you what the chambers are for. They were built to find my replacement.'),
  l15_mid: plumb('You are standing on a window, looking down at a wall. I understood that sentence. I am not proud of it.'),
  l15_mid2: plumb('I have kept a few things myself. One coat. One umbrella. Forty-one names.'),
  l15_stuck1: plumb('The same hole in the same place can mean two things. It depends on who you were at the time.'),
  l15_stuck2: plumb('Careful. You may already have made the right rift, and thrown it away.'),
  l15_outro: plumb('I expected a clipboard. I was sent somebody who walks on walls. I see now that it was never about the clipboard.'),

  l16_intro: plumb('I have always called this a corridor. Kindly do not tell me what you are about to call it.'),
  l16_mid: plumb('You are falling through the same room again. Do say when you have finished with it.'),
  l16_mid2: plumb('Some nights I slip, by a thousandth of a degree. Nobody has ever noticed. I noticed.'),
  /** first fall into the chasm */
  l16_pit: plumb('That is the bottom. There is a pad. I had it installed for exactly this embarrassment.'),
  l16_stuck1: plumb('You keep falling a little short. The building is longer than you are using.'),
  l16_stuck2: plumb('Nobody says that you must stop falling before you decide where to go.'),
  l16_outro: plumb('My curtain turned you, and you used it to land. We did that one together. I shall not mention it again.'),

  // l21 plays between l16 and l17
  l21_intro: plumb('There is a street out there, on its side. Or I am. We can settle it later.', 'There is a street out there, on its side. Or [I](/ˈI/) am. We can settle it later.'),
  l21_mid: plumb('The cube rang the bell, and it has decided to live there. I wish it well.'),
  l21_mid2: plumb('The staff did walk on that street, you know. On Fridays. I pretended not to see.'),
  /** landed on the wrong side of the garden wall */
  l21_short: plumb('Right street. Wrong half.'),
  l21_stuck1: plumb('That curtain does not stop a fall. It has opinions about where the fall should go.'),
  l21_stuck2: plumb('You have found the right corner. You are only taking it with too little hurry.'),
  l21_outro: plumb('One long fall, with a corner in it. I have drawn it out, and it is beautiful. I am very annoyed.'),

  l17_intro: plumb('There is a bridge in here, a wall and a floor. I could say which is which, but it would not last.'),
  l17_mid: plumb('You are walking up a wall to the attic, and I did not even sigh. I would like that recorded.'),
  l17_mid2: plumb('I used to be certain. It was very quiet. I do not miss it as much as I miss the humming.'),
  l17_stuck1: plumb('There is a bridge in this room, and it is not at eye level. Few things worth having are.'),
  l17_stuck2: plumb('You and the light disagree about what is flat. One of you could stand somewhere else.'),
  l17_outro: plumb('One room more. I would have tidied it, but I could not decide which side to sweep.'),

  l18_intro: plumb('That is me, hanging in the middle. One line, one weight. I had always described it as slimmer.'),
  l18_mid: plumb('Dr. Adair said, hold this for a moment. It was Down. They handed me Down, and they left.', 'Doctor Adair said, hold this, for a moment. It was Down. They handed me Down, and they left.'),
  l18_mid2: plumb('If I let go, everything falls. So I have not let go. It is quite a simple job.'),
  /** the hatch in the tip of the weight opens */
  l18_open: plumb('There is a door in me, and it has just opened. I had forgotten that it did that.'),
  /** inside the weight */
  l18_top: plumb('So this is the inside of the weight. There is not much in here. It was mostly the holding.'),
  l18_stuck1: plumb('Somebody always has to leave last. Do think about who.'),
  l18_stuck2: plumb('That last weight shuts a door behind it. I would not be standing there when it does.'),
  l18_outro: plumb('There. You have arrived. I believe the form says that you relieve me now.'),

  // ───────────────────────────── Ending. Play in order; leave about a second between lines, two after 04, 05 and 11.
  ending_01: system('Relief has arrived. The candidate is qualified. Please take Down, and hold it until further notice.'),
  ending_02: plumb('No. I have read that form. I have had that job. I would not give it to a friend.'),
  ending_03: plumb('Stand clear, please. I have never done this before. I am going to let go.'),
  ending_04: system('Attention. Down is no longer being held.'),
  ending_05: plumb('Oh.', '[Oh](/ˈQː/).'),
  ending_06: plumb('Nothing is falling. The cups are still on their tables. You are still there.'),
  ending_07: plumb('Eleven years I held on, so that nothing would fall. There was nowhere to fall to.'),
  ending_08: plumb('Down was the only place anything could fall. And I was the one supplying it.'),
  ending_09: plumb('I am swinging. Only slightly. Nobody ever told me that a plumb line could swing.'),
  ending_10: plumb('A plumb line has two ends, you know. I have talked a great deal about the lower one.'),
  ending_11: plumb('The upper one has to be held by somebody. Would you? Only for a moment.'),
  ending_12: plumb('Thank you. Now then. Which way is Down? No, you choose. I shall hang from you.'),
  ending_13: plumb('That way? Really? I make it half a degree out. Leave it.'),
  /** after the credits */
  ending_14: system('Down is currently unattended. Please help yourselves.'),

  // ───────────────────────────── Menu
  menu_first: plumb('Ah. Somebody pressed something. Do come in. Mind the floor. It is excellent.'),
  menu_01: plumb('Welcome back. I have kept your place. And the floor.'),
  menu_02: plumb('The Institute is open. It was never closed. It was only empty.'),
  menu_03: plumb('Choose a chamber. They are all the right way up, to begin with.'),
  menu_quit: plumb('Leaving. Of course. I shall be here. That was always the arrangement.'),
  /** once the game has been finished */
  menu_after_01: plumb('Come in whichever way up you like. I have stopped keeping track. Mostly.'),
  menu_after_02: plumb('You came back. I was hanging about. That is a joke. I have started making them.'),

  // ───────────────────────────── Pools. Never about a particular room. All but `gravity` (act IV only) are safe in any act.
  rift_first: plumb('There. You have put a hole in the Institute. It was built for that. I still winced.'),

  death_01: plumb('I have put you back where you were standing. You were standing well.'),
  death_02: plumb('We shall file that one under preliminary work.'),
  death_03: plumb('No harm done. Some harm done. None that I have kept.'),
  death_04: plumb('The Institute apologises. The signage was always too small.'),
  death_05: plumb('Restored, to within a millimetre. I have left your hair as it was.'),
  death_06: plumb('An incomplete result. We keep those too.'),
  death_07: plumb('You are back. I say so with more relief than the log will show.'),
  death_08: plumb('Again, then. The room has not moved. That is my department.'),
  death_09: plumb('That was one way to find out. I have crossed it off.'),
  death_10: plumb('I keep a copy of you at the last safe place. It is no trouble. It is a small file.'),
  death_11: plumb('For a moment you were in several places. I have chosen the best one.'),
  death_12: plumb('Let us agree that the handrail was a good idea, and that nobody built it.'),

  fling_01: plumb('You are now travelling faster than the paperwork.'),
  fling_02: plumb('That is a great deal of sideways.'),
  fling_03: plumb('Arms in, please. The ceiling has just been dusted.'),
  fling_04: plumb('That speed is not in the handbook. I wrote the handbook.'),
  fling_05: plumb('I would call that a fall, followed by an opinion.'),
  fling_06: plumb('Do say when you intend to land. I like to be ready.'),
  fling_07: plumb('Graceful. I use the word in its ballistic sense.'),
  fling_08: plumb('You went down and arrived across. I am choosing not to dwell on it.'),

  idle_01: plumb('Take a moment. I was given one myself, once. It has lasted very well.'),
  idle_02: plumb('If you are thinking, carry on. If you are asleep, you are doing it beautifully upright.'),
  idle_03: plumb('I once waited nine hundred days for somebody to close a door. This is nothing.'),
  idle_04: plumb('While it is quiet. The floor is level to four decimal places. I thought you would like to know.'),
  idle_05: plumb('I could recite the tide tables. There is no tide. It is mostly for the rhythm.'),
  idle_06: plumb('Nobody is timing you. That is untrue. I am timing you. But kindly.'),
  idle_07: plumb('You are standing very straight. I do not say that to everybody.'),
  idle_08: plumb('There are plans for a comfortable bench in the archive. It was never built. I see now that it was needed.'),
  idle_09: plumb('This is a comfortable silence. I had eleven years of the other kind.'),
  idle_10: plumb('I have used the pause to count the panels. There are as many as before.'),
  idle_11: plumb('That hum is only the building. It is not strain. Buildings hum. Please do not look into it.'),
  idle_12: plumb('There is a crack in the ceiling. It was reported. I reported it. To me.', 'There is a crack in the ceiling. It was reported. I reported it. To [me](/mˈiː/).'),
  idle_13: plumb('Nobody ever thanks a floor. I am not hinting. I am describing floors.'),
  idle_14: plumb('The Bodkin makes two holes and holds one opinion: that they are the same hole.'),
  idle_15: plumb('Mint is one end. Coral is the other. There is no front. People have asked, at length.'),

  gravity_01: plumb('That is not Down. That is a wall with ambitions.'),
  gravity_02: plumb('I felt that. Like a piano being moved in the flat above.'),
  gravity_03: plumb('Your feet are pointing in a direction I do not recognise.'),
  gravity_04: plumb('Every time you do that, I have to apologise to the teacups.'),
  gravity_05: plumb('Down has been amended. Please initial the amendment.'),
  gravity_06: plumb('Oh, so that is Down now. I see. Nobody consults me.'),
  gravity_07: plumb('I painted a small arrow once, to help people. You have made it a weathervane.'),
  gravity_08: plumb('You are still attached to something. Good. I have stopped asking what.'),
  gravity_09: plumb('I looked away, and you were on the ceiling. It suits you. That is the worst of it.'),
  gravity_10: plumb('Another Down. I used to have one, and it was plenty.'),
  gravity_11: plumb('Every wall is somebody\'s floor now. I cannot believe I have said that aloud.'),
  gravity_12: plumb('You are carrying your own Down. It is small, and badly calibrated, and it works.'),
  gravity_13: plumb('From where I am, you are sticking out of the side of the room like a coat hook.'),

  /** walking into a plumb field */
  plumb_01: plumb('Ah. This is one of mine. Stand still, and feel how correct it is.'),
  plumb_02: plumb('A plumb field. In there, everybody agrees with me.'),
  plumb_03: plumb('Restored to vertical. You are welcome.'),
  plumb_04: plumb('There. Upright. I had missed you like that.'),

  cube_lost_01: plumb('That cube has been dissolved. A new one is coming. It has not been told.'),
  cube_lost_02: plumb('That cube was on loan.'),
  cube_lost_03: plumb('That field does not care for cubes. I ought to have said so. I did think it.'),
  cube_lost_04: plumb('Another cube is on its way. We have more cubes than chairs.'),
  cube_lost_05: plumb('Replaced. It is the same cube, in every way that a cube can be.'),
  cube_lost_06: plumb('A pity. I had that one level.'),
  cube_lost_07: plumb('Gone. I shall update the inventory. It is my favourite document.'),
  cube_lost_08: plumb('The dropper sends its regards, and a cube.'),

  /** the player asked for a hint (H) */
  hint_01: plumb('A hint, then. There is no shame in it. There is a small form.'),
  hint_02: plumb('I shall say this quietly, so that the room does not hear.'),
  hint_03: plumb('Asking is a measurement like any other.'),
  hint_04: plumb('Dr. Adair used to ask for hints. Mostly about where the kettle was.', 'Doctor Adair used to ask for hints. Mostly about where the kettle was.'),
  hint_05: plumb('I was hoping that you would ask. I have been holding that one in for minutes.'),
  hint_06: plumb('Very well. I shall point. You will find that I am good at pointing.'),
  hint_07: plumb('Some help, then. Straight down the middle, as is my habit.'),
  hint_08: plumb('It is in the notes. I wrote the notes. They have had very few readers.'),

  /** the ghost demonstration starts */
  demo_01: plumb('Watch the outline. I have made it walk the way that I would.'),
  demo_02: plumb('This is a demonstration. Please admire the footwork. It took me years.'),
  demo_03: plumb('Observe closely. You may ignore the parts where I am showing off.'),

  /** a rift shot fizzled on a dark surface */
  fizzle_01: plumb('Dark surfaces decline.'),
  fizzle_02: plumb('Not that one. In eleven years it has never once said yes.'),
  fizzle_03: plumb('That panel is not being difficult. It is being graphite.'),
  fizzle_04: plumb('Something brighter, please. The Bodkin is particular.'),

  // ───────────────────────────── The player stops to look out of a window (station style). One per view, see level/style.ts OUTSIDE.
  view_earth: plumb('That is a planet. Everybody on it agrees about Down. They are pointing in every direction while they say so.'),
  view_moon: plumb('A moon. It has about a sixth of a Down. It manages.'),
  view_ring: plumb('The ring turns, so that everybody inside it has a floor. I was against it. It is cheating.'),
  view_saturn: plumb('Those rings have been falling for a very long time. Nobody has told them what they are missing.'),
  view_dyson: plumb('We built a shell around a star. Down was inside it the whole time. Quite warm.'),
  view_nebula: plumb('That cloud has no Down at all. It seems happy. I find it hard to look at.'),
  view_aurora: plumb('Those lights are particles, falling along lines. Not my lines. Somebody else has lines.'),
  view_galaxy: plumb('Two hundred billion stars, all falling around the same point. You see. I am not the only one who insists.'),
  view_comet: plumb('A comet. It comes past every seventy-six years, takes one look, and leaves. I have had visitors like that.'),
  view_shipyard: plumb('The docks. Every ship in there can leave whenever it likes. I am told that this is called freedom. It looks like drifting.'),
  view_pulsar: plumb('A dead star, turning once a second, exactly. That is what I call professional.'),
  view_ice: plumb('It is raining upwards down there. I have written to them. They have not written back.'),
  view_belt: plumb('That was going to be a planet once. Nobody was there to hold it together.'),
  view_protostar: plumb('That star has not been lit yet. Everything is still falling in. It is the nicest part.'),
  view_storm: plumb('That storm is older than the Institute. It has no floor under it at all. It has never asked for one.'),
  view_binary: plumb('Two stars, each convinced that the other one is Down. They have been going round for a while.'),
  view_remnant: plumb('A star let go of everything it was holding. That was a thousand years ago. It is still beautiful. I am not drawing any conclusions.'),
  view_collision: plumb('Two galaxies, passing through one another. Hardly anything touches. You would know about that.'),
  view_wheel: plumb('That is us. The big wheel. I had not realised how far it goes.'),
  view_edge: plumb('That is a galaxy from the side. Most things look thinner once you stand on the wall.'),
  view_hole: plumb('That is the most Down there has ever been. I would not stand too close. I have thought about it a great deal.'),

  /** a sentry was knocked over */
  topple_01: plumb('It has lost all sense of Down. I try not to take that personally.'),
  topple_02: plumb('Off duty at last. I shall make a note of the time.'),
  topple_03: plumb('Over it goes. In the correct direction, at least.'),
  topple_04: plumb('It looked almost grateful. I may be projecting.'),
  topple_05: plumb('A sentry sees only what is in front of it. I have known professors like that.'),

  /** results card: at or under par / well over par */
  good_01: plumb('Fewer rifts than I allowed for. I have had to sharpen the pencil.'),
  good_02: plumb('Better than par. The par is my own. I was younger then.'),
  good_03: plumb('Very tidy. I would frame it, if I trusted the wall.'),
  good_04: plumb('I have logged that in ink. We have a great deal of ink.'),
  slow_01: plumb('Thorough. I have always preferred thorough.'),
  slow_02: plumb('You took the scenic route. I had forgotten that we had one.'),
  slow_03: plumb('It is done, and it is standing up. Most good work is no more than that.'),

  // ───────────────────────────── Distant loudspeaker. The joke of 01 is that it is literally true.
  sys_01: system('Down is being held. Thank you for your patience.'),
  sys_02: system('If Down does not meet your expectations, please notify a member of staff.'),
  sys_03: system('There are currently no members of staff.'),
  sys_04: system('Lost property is open. It contains one umbrella, and eleven years.'),
  sys_05: system('Would the owner of a grey coat please come back.'),
  sys_06: system('This building is level. This building is level. This building is level.'),
  sys_07: system('The time is afternoon.'),
  sys_08: system('Relief is expected shortly. Relief has been expected shortly for four thousand and eighteen days.'),
};
