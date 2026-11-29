// Drills and 8U practice plans carried over word for word from the old
// Loy Training Club app (bryantloy/Loy-family-training). Static content:
// nothing here is saved anywhere. `ages` lists which boys (by slug) see a drill.

export const DRILLS = [
{id:'soc-touch',sport:'Soccer',name:'100-Touch Adventure',mins:10,emoji:'⚽',ages:['bennett','brooks'],desc:'Explore different touches with both feet.',steps:['Find a clear space and get a soccer ball.','Try toe taps, inside touches and outside touches.','Count up to 100 controlled touches, taking breaks as needed.','Finish with a favorite new move.']},
{id:'soc-wall',sport:'Soccer',name:'Wall Pass Precision',mins:12,emoji:'🧱',ages:['bennett','brooks'],desc:'Work on passing accuracy and first touch.',steps:['Choose a safe wall and mark a target.','Pass gently and control the return.','Switch feet often.','Count your accurate passes and try to improve next time.']},
{id:'soc-cones',sport:'Soccer',name:'Cone Maze',mins:12,emoji:'🔀',ages:['bennett','brooks'],desc:'Dribble around cones without losing the ball.',steps:['Set out 4–6 cones or safe markers.','Dribble around each marker under control.','Try both feet and varied directions.','Take a water break and repeat as long as it stays fun.']},
{id:'soc-first',sport:'Soccer',name:'First-Touch Control',mins:12,emoji:'🎯',ages:['bennett'],desc:'Receive passes smoothly into open space.',steps:['Have a partner pass from a comfortable distance.','Receive to the left and right into space.','Alternate feet; scan before receiving.','Finish with a few gentle passes under movement.']},
{id:'soc-juggle',sport:'Soccer',name:'Juggling Ladder',mins:8,emoji:'✨',ages:['bennett','brooks'],desc:'See how many controlled touches you can link.',steps:['Start with drop, touch, catch.','Try two touches before catching.','Beat your own best, not someone else’s.','Celebrate any progress.']},
{id:'soc-shoot',sport:'Soccer',name:'Target Shooting',mins:12,emoji:'🥅',ages:['bennett','brooks'],desc:'Aim for accuracy before power.',steps:['Choose a safe goal with clear space behind it.','Pick a target area.','Shoot a few balls with each foot.','Track how many were on target.']},
{id:'flag-catch',sport:'Flag football',name:'Catch Quest',mins:10,emoji:'🙌',ages:['brooks'],desc:'Fun catches from different angles.',steps:['Use a soft, age-appropriate football and an adult partner.','Start with gentle short-distance tosses.','Try catching in front, to the side, and on the move.','Finish with five fun catches in a row if possible.']},
{id:'flag-throw',sport:'Flag football',name:'Quarterback Targets',mins:10,emoji:'🏈',ages:['brooks'],desc:'Practice throwing toward safe targets.',steps:['Place three soft or safe targets at short distances.','Step toward the target and throw comfortably.','Try five throws toward each target.','Score accuracy, then celebrate good effort.']},
{id:'flag-route',sport:'Flag football',name:'Route Runner',mins:12,emoji:'↗️',ages:['brooks'],desc:'Practice running simple receiver routes.',steps:['Use two cones in a clear grassy area.','Jog a short straight route and catch a gentle pass.','Practice an easy out route and change of direction.','Rest frequently and make it a game.']},
{id:'flag-flags',sport:'Flag football',name:'Flag Pull Tag',mins:10,emoji:'🚩',ages:['brooks'],desc:'Learn balance, pursuit and flag pulling without contact.',steps:['Put on a flag belt in a safe open space.','Have a partner move slowly from side to side.','Approach under control and pull one flag.','Switch roles. No tackling, blocking or pushing.']},
{id:'run-easy',sport:'Running',name:'Conversational Run',mins:25,emoji:'🌿',ages:['bennett','bryson'],desc:'An easy effort run; walk breaks are fine.',steps:['Start with an easy 5-minute warm-up.','Run at a pace that allows full sentences.','Shorten or extend based on how you feel and recent training.','Finish with an easy cooldown. Log the actual distance and time separately.']},
{id:'run-strides',sport:'Running',name:'Relaxed Strides',mins:15,emoji:'⚡',ages:['bryson','bennett'],desc:'Short smooth accelerations, only when fresh.',steps:['Warm up with easy jogging first.','Try 4 relaxed 10–15-second accelerations on flat ground.','Walk back and fully recover between each.','Stop if tight or sore; keep these smooth, not all-out sprints.']},
{id:'run-play',sport:'Running',name:'Movement Games',mins:12,emoji:'🎲',ages:['brooks'],desc:'Short, playful movement rather than distance running.',steps:['Make a mini-course with safe cones or landmarks.','Mix skipping, jogging, hopping and walking.','Try a follow-the-leader round with an adult.','Stop while it is still fun and take lots of breaks.']},
{id:'base-preview',sport:'Baseball',name:'Baseball Skills — Coming Soon',mins:0,emoji:'⚾',ages:['brooks'],desc:'Throwing, fielding and batting games are on the roadmap.',steps:[]}
,{id:'flag-escape',sport:'Flag football',name:'Escape Box',mins:8,emoji:'🦊',ages:['brooks'],desc:'Outsmart a defender and escape through a gate.',steps:['Place four cones in a square about 7 yards across and mark two gates.','Ask an adult or teammate to be a defender who moves carefully.','Run through either gate without losing a flag.','Swap roles and try a different escape route.']}
,{id:'flag-mirror-burst',sport:'Flag football',name:'Mirror & Burst',mins:6,emoji:'⚡',ages:['brooks'],desc:'React to a partner and accelerate into space.',steps:['Set two cones about 5 yards apart.','Face a partner and mirror their side steps for 4 seconds.','When Dad claps, burst toward your own safe finish gate.','Switch who leads and keep the game short and fun.']}
,{id:'flag-color',sport:'Flag football',name:'Color Gate Challenge',mins:7,emoji:'🌈',ages:['brooks'],desc:'Make a fast decision and change direction.',steps:['Make three gates with different colored cones.','Start in the middle and wait for Dad to call a color.','Run through the correct gate, stop under control, and walk back.','Try a few visual signals instead of spoken colors.']}
,{id:'flag-one-cut',sport:'Flag football',name:'One Cut & Go',mins:7,emoji:'↪️',ages:['brooks'],desc:'Learn to plant, escape, and accelerate.',steps:['Mark a short alley with cones.','Jog toward an adult who stands still like a defender.','Make one safe cut around them and accelerate to a finish cone.','Try both directions; focus on balance, not winning a sprint.']}
];

export const PRACTICE_FUNDAMENTALS = [
{min:8,name:'Warm-up + Flag Tag',detail:'Jog, shuffle, skip and play flag-tag in a 10×10-yard box. No collisions; rotate chasers.'},
{min:10,name:'Flag Pulling Angles',detail:'Partners jog diagonally between cones. Defender approaches under control, eyes on hips, reaches for flag. Switch every turn.'},
{min:10,name:'Catch and Route Stations',detail:'Small groups rotate: soft-hand catches; slant, out and go routes (short distances); everyone throws and catches.'},
{min:3,name:'Water + Reset',detail:'Mandatory water break; coaches move cones and introduce the next activity.'},
{min:10,name:'Handoffs + Ball Security',detail:'Quarterback/runner exchange with two hands; runners keep ball tucked; add a gentle cone weave and swap roles.'},
{min:9,name:'One Simple Play + Defense',detail:'Teach one formation/play with a walk-through then jogging reps. Defenders practice staying between runner and goal.'},
{min:10,name:'Mini-Scrimmage + Huddle',detail:'Small-sided, no-contact game; rotate every position. End with one skill success and a team cheer.'}
];

export const PRACTICE_AGILITY = [
{min:8,name:'Movement warm-up + Freeze Plant Go',detail:'Jog, skip and shuffle; react to freeze calls and stop in balance.'},
{min:10,name:'Mirror + Burst and Color Gates',detail:'Two parallel stations: partner reaction and decision-based sprint gates; rotate every five minutes.'},
{min:10,name:'One-Cut Alley + Escape Box',detail:'Start versus passive defenders, then 1v1 in a 7×7-yard escape box. Swap roles often.'},
{min:3,name:'Water Break',detail:'Hydrate, rearrange cones and explain the next game.'},
{min:10,name:'Sharks and Minnows',detail:'Short crossings with controlled flag pulling and immediate re-entry.'},
{min:9,name:'Flag Gauntlet + Angles',detail:'Small groups: evade stationary-line defenders; defenders use safe pursuit angles.'},
{min:10,name:'Small-sided Game + Huddle',detail:'3v3 or league-appropriate modified game; prompt players to identify space; praise decisions.'}
];

export const COACH_DRILLS = [
{name:'Mirror the Hips',tag:'Defense · 6–8 min',how:'Pairs face each other across 2–3 yards. Attacker side-steps inside a cone lane; defender mirrors without reaching or touching. Add flag pull at walking pace.',cue:'Watch the hips, stay balanced; do not lunge.'},
{name:'Sideline Flag Pull',tag:'Defense · 8 min',how:'Runner starts near a sideline and jogs toward a cone. Defender takes an inside-out pursuit angle to pull the flag before the cone. Change roles every rep.',cue:'Slow feet near the runner, eyes on the belt.'},
{name:'Catch Circle',tag:'Receiving · 8 min',how:'3–4 kids per coach, soft tosses from a few steps away. Catch, tuck, and pass ball back; vary chest-high and gentle side throws.',cue:'Watch the ball into your hands; praise attempts.'},
{name:'Slant / Out / Go',tag:'Routes · 10 min',how:'Mark simple landmarks with cones. Each receiver practices a short slant, out and straight go. One runner per lane; pass with plenty of space.',cue:'Run to the cone, cut clearly, turn to see the ball.'},
{name:'Handoff Highway',tag:'Offense · 8 min',how:'Two short lines, one quarterback and one runner. Walk through handoffs, tuck and turn upfield, then run past a cone. Rotate QB and runner.',cue:'Secure the exchange first; speed comes later.'},
{name:'Cone Gate Defense',tag:'Defense · 8 min',how:'Set up two cone gates. Ball carrier chooses one; defender shuffles to stay between the runner and the scoring gate, then tries a controlled flag pull.',cue:'Take angles instead of chasing directly behind.'}

,{name:'Escape Box 1v1',tag:'Evasion · 7 min',how:'Make a 7×7-yard square with two exit gates on opposite sides. One ball carrier tries to escape through either gate before one defender pulls a flag. Run 3–5-second reps; swap roles quickly.',cue:'Make the defender choose, plant once, then accelerate into open space.'}
,{name:'Mirror + Burst',tag:'Reaction · 6 min',how:'In pairs, leader moves side-to-side between cones for 4 seconds; partner mirrors. On a coach clap, both sprint toward separate safe gates. Rotate leader.',cue:'Eyes up, balanced feet; accelerate quickly after the signal.'}
,{name:'Sharks and Minnows',tag:'Evasion game · 8 min',how:'Set a 12×15-yard grid. Two sharks try to pull flags while minnows cross to the opposite end. Players whose flags are pulled become sharks next round. No blocking or contact.',cue:'Look for spaces, change speed and direction; avoid crowding.'}
,{name:'Color Gate Reaction',tag:'Agility · 6 min',how:'Set out three colored cone gates, 4–6 yards apart. Coach calls a color and runner accelerates through that gate, then walks back. Progress to a visual color signal instead of a call.',cue:'Read the signal, push toward the opening, stop under control.'}
,{name:'One-Cut Alley',tag:'Running · 7 min',how:'Build a 5×12-yard alley and put one passive defender near the middle. Runner attacks forward, makes one controlled cut around the defender, then runs through the finish gate. Defender progresses from stationary to walking.',cue:'Run at space, make one decisive cut, then go north–south.'}
,{name:'Fox and Hound',tag:'Reaction · 6 min',how:'Two kids start side by side a few yards apart in parallel lanes. Runner chooses when to accelerate toward the finish line; chaser reacts and tries to arrive alongside. Switch roles and keep lanes separated.',cue:'Surprise with a speed change; reaction matters more than pure speed.'}
,{name:'Treasure Island',tag:'Movement game · 8 min',how:'Scatter beanbags inside a marked zone. In small teams, kids retrieve one at a time while one roaming defender tries to pull flags. After a flag pull, player returns treasure and restarts. Rotate defender.',cue:'Scan, find a safe route and keep moving; praise smart choices.'}
,{name:'Flag Gauntlet',tag:'Flag pulling + evasion · 8 min',how:'Set a narrow 4×15-yard corridor with 2–3 defenders each confined to their own crosswise line. Runners move through one at a time. Defenders shuffle rather than collide. Widen the lane if needed.',cue:'Runner: change speed and choose a gap. Defender: shuffle and reach for flag only.'}
,{name:'Freeze, Plant, Go',tag:'Deceleration · 6 min',how:'Each player jogs toward a cone. Coach calls freeze; players stop balanced, then point left or right and accelerate for 3 yards on the next cue. Start slow and keep plenty of space.',cue:'Short steps to slow down, stay upright, then push away.'}
,{name:'Sideline Escape',tag:'Game sense · 7 min',how:'Make a 6×10-yard field with one defender near the sideline. Runner begins toward the edge, then searches for a cutback lane to the middle gate. Defender moves at half speed before adding pressure.',cue:'The sideline is another defender; see the field and cut into space.'}

];

