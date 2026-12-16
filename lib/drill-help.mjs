// Kid-friendly "What is this?" notes for every drill in the training library
// (lib/training-data.mjs), shown when a boy taps a drill. Kept separate so the
// drill text carried over from the old app stays word for word.
// what: what the drill is, in plain words. why: what it helps with.
// tip: one thing to remember (optional).

export const DRILL_HELP = {
  'soc-touch': {
    what: 'A "touch" is any time your foot taps the ball. In this drill you stay in one spot and keep the ball close, tapping it over and over with different parts of your feet: toe taps on top of the ball, and rolling it side to side with the inside and outside of each foot.',
    why: 'The more touches you get, the more the ball feels like part of your foot, so it stays close when you dribble in a game.',
    tip: 'Go slow and controlled first. Speed comes later.',
  },
  'soc-wall': {
    what: 'You pass the ball against a wall and stop it when it comes back, like the wall is your teammate. Pick a spot on the wall (a brick, a chalk mark) and try to hit it every time.',
    why: 'It trains accurate passes and a soft "first touch", which means stopping the ball so it lands right where you want it.',
    tip: 'Pass with the inside of your foot and lock your ankle.',
  },
  'soc-cones': {
    what: 'Set out cones (or shoes, cups, anything) and dribble the ball in and out of them without knocking them over or losing the ball.',
    why: 'It trains close control and quick changes of direction, like getting around a defender.',
    tip: 'Small touches. The ball should never be more than a step away.',
  },
  'soc-first': {
    what: 'Your "first touch" is the very first time you touch a ball that is passed to you. Instead of just stopping it dead, you push it a little to the left or right into open space so you are ready for your next move.',
    why: 'A good first touch buys you time in a game, so you can pass, shoot or dribble before a defender gets there.',
    tip: 'Look over your shoulder before the ball gets to you so you know where the space is.',
  },
  'soc-juggle': {
    what: 'Juggling means keeping the ball up in the air with your feet, thighs or head without letting it hit the ground. A "ladder" means you build up step by step: drop it, kick it up once, catch it, then try two kicks, then three.',
    why: 'It trains balance, timing and a soft touch on the ball.',
    tip: 'Kick with your laces and keep your toe pointed a little up, so the ball goes straight up.',
  },
  'soc-shoot': {
    what: 'Pick a spot in the goal (a corner, or a cone set in the goal) and try to hit it. You are aiming, not blasting it as hard as you can.',
    why: 'In games, a shot placed in the corner beats the keeper more often than a hard shot right at them.',
    tip: 'Plant your other foot next to the ball, pointing at your target.',
  },
  'flag-catch': {
    what: 'Someone tosses you a football and you catch it, starting close and easy. Then you try catching it in front of you, off to the side, and while you are moving.',
    why: 'Catching is the most important skill for getting the ball in flag football.',
    tip: 'Make a diamond with your thumbs and pointer fingers and watch the ball all the way into your hands.',
  },
  'flag-throw': {
    what: 'Set up a few targets (a bucket, a hula hoop, a tree) and try to throw the football so it hits them.',
    why: 'It helps you throw where you mean to, so your teammate can catch it.',
    tip: 'Point your front shoulder at the target and step toward it as you throw.',
  },
  'flag-route': {
    what: 'A "route" is the path a player runs to get open for a catch. A straight route is running straight ahead. An "out" route is running a few steps, then turning toward the sideline.',
    why: 'Running the same route every time helps the quarterback know exactly where you will be.',
    tip: 'Turn your head and get your hands up as soon as you make your turn.',
  },
  'flag-flags': {
    what: 'A game of tag where, instead of tagging, you grab the flag off the other person\'s belt. Just like a "tackle" in flag football.',
    why: 'It teaches you to chase someone under control and grab the flag without pushing or bumping.',
    tip: 'Watch their belly button and hips, not their feet or arms.',
  },
  'run-easy': {
    what: 'An easy run is a run slow enough that you could talk in full sentences the whole time. People call it "conversational pace". If you can only say a word or two, slow down. Walking for a minute is totally fine.',
    why: 'Easy running builds your endurance without wearing you out, so you can run longer and stay healthy. Most of your running should feel like this.',
    tip: 'If you are not sure, go slower. Nobody ever got hurt from running too easy.',
  },
  'run-strides': {
    what: 'Strides are short, smooth speed-ups. On flat ground, start jogging, then slowly speed up over about 15 seconds (about the length of a football field) until you are running fast but relaxed, around 8 out of 10 effort. Then slow down, stop, and walk back to the start. Do 4 of them, usually right after an easy run.',
    why: 'They teach your legs to run fast and smooth with good form, without making you tired. They also wake your legs up before a race.',
    tip: 'They are NOT sprints. Stay relaxed: loose hands, loose face, tall body.',
  },
  'run-play': {
    what: 'A mini obstacle course where you skip, hop, jog and walk between cones or spots in the yard, or play follow-the-leader with Dad.',
    why: 'It makes you faster and better at moving your body, and it is fun.',
    tip: 'Stop while it is still fun.',
  },
  'base-preview': {
    what: 'Baseball drills like throwing, catching grounders and batting games are coming soon.',
    why: 'Nothing to do yet.',
  },
  'flag-escape': {
    what: 'Make a box with four cones and pick two sides as "gates". A defender is in the box with you. Your job is to get out through one of the gates without the defender grabbing your flag.',
    why: 'It teaches you to fake one way and go the other, like getting away from a defender in a game.',
    tip: 'Make the defender pick a side first, then go the other way fast.',
  },
  'flag-mirror-burst': {
    what: 'Stand facing a partner. When they step side to side, you copy them like a mirror. When Dad claps, you both race to a finish spot.',
    why: 'It makes you quicker to react and quicker to take off.',
    tip: 'Stay low and bounce on your toes so you are ready to go.',
  },
  'flag-color': {
    what: 'Set up three "gates" made of different colored cones. Stand in the middle. When Dad calls a color (or holds one up), run through that gate as fast as you can, then stop.',
    why: 'In games you have to decide fast and then run. This practices both.',
    tip: 'Listen, decide, go. Then stop with short choppy steps.',
  },
  'flag-one-cut': {
    what: 'A "cut" is a sharp change of direction. You run toward someone standing still like a defender, make one quick cut around them, then run fast to the finish cone.',
    why: 'One good cut is often all you need to get past a defender.',
    tip: 'Plant your outside foot hard, then push off the other way.',
  },
};

// Plain-words help for run types in a running plan.
export const RUN_HELP = {
  easy: {
    name: 'Easy run',
    emoji: '🌿',
    what: 'Run slow enough that you could talk in full sentences the whole time. If you are breathing hard, slow down. Walking for a minute is fine.',
    why: 'Easy miles build your endurance without wearing you out. Most of your running should feel like this.',
  },
  strides: {
    name: 'Easy run + strides',
    emoji: '⚡',
    what: 'Do your easy run first. Then on flat ground, do the strides: speed up smoothly over about 15 seconds to fast but relaxed (8 out of 10), slow down, and walk back. Rest until your breathing is normal before the next one.',
    why: 'Strides keep your legs quick and your form smooth, without making you tired.',
  },
  steady: {
    name: 'Steady run',
    emoji: '🔥',
    what: 'Start with an easy mile. Then run the middle part "comfortably hard": about 6 or 7 out of 10, where you can say a few words but not hold a conversation. Finish with an easy mile.',
    why: 'It teaches your body to hold a strong pace for a long time, which is what race day feels like.',
  },
  long: {
    name: 'Long run',
    emoji: '🛣️',
    what: 'Your most important run of the week. Go slower than your easy pace, and finish feeling like you could have kept going a little more. Walk breaks are smart: try walking 1 minute every mile. Bring water, and eat a snack before if it will take over an hour.',
    why: 'Long runs build the engine that carries you the whole way on race day. Slow is the point.',
  },
  pace: {
    name: 'Race-pace run',
    emoji: '🎯',
    what: 'Warm up with an easy mile. Then run the short pieces at the speed you want to hold on race day: for a 45-minute 10K that is about 7:15 a mile. It should feel hard but steady, not a sprint. Jog easy between pieces until your breathing settles, then finish easy.',
    why: 'Your body learns exactly what race pace feels like, so on race day you do not start too fast.',
  },
  shakeout: {
    name: 'Shakeout',
    emoji: '🪶',
    what: 'A very short, very easy jog. Just loosen up your legs.',
    why: 'It keeps your legs feeling fresh the day before you race.',
  },
  race: {
    name: 'Race day',
    emoji: '🏅',
    what: 'Start slower than you think you should. The first few miles should feel easy, because you are rested and excited. Drink at the water stops, walk through them if you like, and save your fast running for the last mile.',
    why: 'You did the training. Enjoy it!',
  },
};
