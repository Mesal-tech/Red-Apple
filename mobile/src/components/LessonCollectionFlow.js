import React, { useLayoutEffect, useMemo, useState } from 'react';
import {
  Image,
  KeyboardAvoidingView,
  Modal,
  Platform,
  ScrollView,
  StatusBar,
  Text,
  TextInput,
  TouchableOpacity,
  View,
  useWindowDimensions,
} from 'react-native';
import { Feather, Ionicons } from '@expo/vector-icons';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import * as ImagePicker from 'expo-image-picker';
import { useTheme } from '../context/ThemeContext';

const CHAPTERS = [
  {
    title: 'Autism 101: The Basics',
    description: 'An explanation of what autism is, who it affects, and what we know about human neurodiversity.',
    icon: 'bulb-outline',
    slides: [
      {
        title: 'Autism 101: The Basics',
        icon: ['bulb-outline', 'snow-outline', 'git-network-outline'],
        paragraphs: [
          'Autism spectrum disorder (ASD) is a developmental condition associated with differences in the brain. It can shape how a person communicates, interacts with other people, learns, moves, and experiences their surroundings.',
          'The word “spectrum” describes the wide range of experiences, support needs, strengths, and challenges among autistic people. It is not a single scale, and one person’s experience cannot stand in for another’s.',
          'Autistic people may communicate in different ways, prefer familiar routines, have focused interests, or experience sights, sounds, textures, and other sensations differently. A person may have some of these experiences and not others.',
          'This introduction is for learning and understanding. Only a qualified professional can assess or diagnose autism.',
        ],
      },
      {
        title: 'What Does Autism Look Like?',
        icon: 'extension-puzzle-outline',
        paragraphs: ['Autistic people can have a wide variety of traits. A trait may be noticeable in one setting and less noticeable in another. These examples are not a checklist and do not diagnose autism.'],
        bullets: [
          ['Social communication', 'Conversation, nonverbal cues, or adjusting to different social settings may work differently.'],
          ['Sensory differences', 'Sounds, lights, clothing, textures, tastes, or temperature may feel more or less intense.'],
          ['Routines and repetition', 'Familiar routines, repeated movements, or repeated words can be comforting or meaningful.'],
          ['Focused interests', 'A person may develop deep, lasting interests and enjoy learning details about them.'],
        ],
        footer: 'People without autism can share some of these traits too. A clinician considers a person’s development and overall experiences when assessing autism.',
      },
      {
        title: 'Autism Across the Lifespan',
        icon: 'book-outline',
        paragraphs: [
          'Autism begins in the developmental period, though traits may become more noticeable as a person’s surroundings and social demands change. Some people are identified in childhood; others receive an assessment later in life.',
          'Autism is present across cultures, communities, and backgrounds. The way traits are understood or recognized can differ between people and settings.',
          'An assessment is a conversation about development and everyday experiences, not a score from this lesson. If you have questions about yourself or a child, a qualified healthcare professional can discuss what an evaluation involves.',
        ],
      },
      {
        title: 'A world of different minds',
        quote: 'The world needs all kinds of minds.',
        attribution: 'Temple Grandin, autistic scientist',
      },
      {
        title: 'Celebrating Different Brains',
        icon: 'people-outline',
        paragraphs: [
          'Neurodiversity describes the natural variation in how people think, learn, communicate, and experience the world. It encourages us to understand differences without reducing a person to a diagnosis.',
          'Autistic people are not all alike. Some may have strengths in detailed learning, memory, visual or auditory learning, or particular subjects; others may have different strengths. No strength is shared by every autistic person.',
          'Respect starts with listening to each person. Ask what helps, respect communication preferences, and make room for different ways to participate.',
        ],
      },
    ],
  },
  {
    title: 'Sensory Experiences',
    description: 'Explore how everyday sounds, light, textures, and routines can feel different from person to person.',
    icon: 'eye-outline',
    slides: [
      {
        title: 'A Different Sensory World',
        icon: 'eye-outline',
        paragraphs: [
          'Sensory experiences can include sight, sound, touch, taste, smell, movement, and awareness of the body. An autistic person may be more sensitive to some sensations and less sensitive to others.',
          'The same person can respond differently depending on the setting, their energy, or what else is happening around them. There is no single sensory profile that describes everyone.',
        ],
      },
      {
        title: 'Notice the environment',
        icon: 'volume-medium-outline',
        paragraphs: ['A crowded room, buzzing lights, strong smells, a scratchy fabric, or several conversations at once can take effort to process. Something subtle to one person may be intense to another.'],
        bullets: [
          ['Sound', 'Volume, sudden noises, overlapping voices, or certain pitches.'],
          ['Light and movement', 'Glare, flicker, bright colors, or busy visual spaces.'],
          ['Touch and texture', 'Clothing seams, food textures, temperature, or unexpected contact.'],
        ],
      },
      {
        title: 'When sensations build up',
        icon: 'flash-outline',
        paragraphs: ['A person may need a break when many sensations arrive at once. They might move away, cover their ears, become quiet, or communicate that they need space. These responses are signals to understand, not behavior to judge.'],
        bullets: [
          ['Pause', 'Reduce noise or other input when possible.'],
          ['Offer choice', 'Ask whether the person wants company, quiet, or a change of place.'],
          ['Allow time', 'Give space to recover without demanding an immediate explanation.'],
        ],
      },
      {
        title: 'Make room for comfort',
        icon: 'options-outline',
        paragraphs: ['Small adjustments can make a space easier to use. Ask the person what works for them; the person experiencing the environment is the best guide to their preferences.'],
        bullets: [
          ['Lower the load', 'Offer a quieter area, softer lighting, or fewer competing sounds.'],
          ['Prepare ahead', 'Explain what to expect and give notice before changes where possible.'],
          ['Keep helpful tools available', 'Let the person choose items or strategies that support their comfort.'],
        ],
      },
    ],
  },
  {
    title: 'Everyday Life',
    description: 'A practical look at routines, communication, and ways to make daily environments more welcoming.',
    icon: 'sunny-outline',
    slides: [
      {
        title: 'Everyday Routines',
        icon: 'sunny-outline',
        paragraphs: [
          'A routine can make the day feel easier to follow. Predictable steps may help with transitions between waking up, getting ready, travelling, working, learning, and resting.',
          'Routines are personal. Some people like a detailed plan; others prefer a few clear anchors in the day. Ask what is useful rather than assuming one approach works for everyone.',
        ],
      },
      {
        title: 'Make changes easier to follow',
        icon: 'calendar-outline',
        paragraphs: ['Unexpected changes can take extra effort. When a plan has to change, a little context and time to adjust can help.'],
        bullets: [
          ['Give notice', 'Share a change as early as you can.'],
          ['Be specific', 'Explain what is changing, what is staying the same, and what happens next.'],
          ['Use a preferred format', 'A written note, calendar, reminder, or spoken explanation may help. Ask which works best.'],
        ],
      },
      {
        title: 'Communicate with care',
        icon: 'chatbubble-ellipses-outline',
        paragraphs: ['People communicate in different ways and at different speeds. Clear, direct language can make a conversation easier to follow.'],
        bullets: [
          ['Say what you mean', 'Avoid relying on hints or unspoken expectations.'],
          ['Allow processing time', 'A pause does not always mean someone has not heard you.'],
          ['Respect communication choices', 'Speech, writing, gestures, or communication devices are all ways to share a message.'],
        ],
      },
      {
        title: 'Support everyday independence',
        icon: 'hand-left-outline',
        paragraphs: ['Support should make it easier for a person to take part in the ways they choose. Offer help without taking over, and check whether the support is still wanted.'],
        bullets: [
          ['Offer options', 'A small number of clear choices can make decisions easier to navigate.'],
          ['Break down a task', 'If useful, describe one step at a time.'],
          ['Notice what works', 'Keep strategies that help and adjust those that do not.'],
        ],
      },
    ],
  },
  {
    title: 'Strengths & Support',
    description: 'Recognize individual strengths and explore how supportive communities make room for different needs.',
    icon: 'heart-outline',
    slides: [
      {
        title: 'Every Person Has Strengths',
        icon: 'heart-outline',
        paragraphs: [
          'Autistic people have individual strengths, interests, and support needs. Some people enjoy deep focus, careful attention to detail, or learning a subject in depth; other strengths may be less visible or different.',
          'A strength is not a requirement. Avoid assuming what someone can do based on a diagnosis, and give each person space to describe what matters to them.',
        ],
      },
      {
        title: 'Ask what support looks like',
        icon: 'help-circle-outline',
        paragraphs: ['Support is most useful when it fits the individual and the situation. A good first step is to ask a clear, respectful question and listen to the answer.'],
        bullets: [
          ['Ask, don’t assume', '“Would a quieter place help?” leaves room for the person to choose.'],
          ['Respect boundaries', 'A person can decline help or ask for a different kind.'],
          ['Check in later', 'Needs can change across days and settings.'],
        ],
      },
      {
        title: 'Build supportive spaces',
        icon: 'home-outline',
        paragraphs: ['A welcoming space makes participation possible without asking someone to hide who they are. Small changes can reduce barriers and communicate respect.'],
        bullets: [
          ['Make expectations clear', 'Share plans and instructions in a concrete, accessible way.'],
          ['Offer flexibility', 'Allow breaks, different ways to contribute, or a quieter option.'],
          ['Value the person', 'Focus on access, comfort, and the person’s own goals.'],
        ],
      },
    ],
  },
  {
    title: 'Building Understanding',
    description: 'Bring the collection together with ideas for listening, learning, and building a more inclusive world.',
    icon: 'sparkles-outline',
    slides: [
      {
        title: 'Listen to Autistic People',
        icon: 'sparkles-outline',
        paragraphs: [
          'There is no single autistic experience. Listening to autistic people about their own lives helps replace assumptions with real perspectives.',
          'People may describe themselves using different language. When you are unsure, ask what wording they prefer and follow their lead.',
        ],
      },
      {
        title: 'Keep learning, stay curious',
        icon: 'book-outline',
        paragraphs: ['Reliable information can help families, friends, colleagues, and communities understand autism more clearly. Look for sources that include autistic voices and distinguish general information from an individual’s needs.'],
      },
      {
        title: 'When you have questions',
        icon: 'medical-outline',
        paragraphs: ['A lesson cannot assess or diagnose autism. If you have questions about development, communication, sensory experiences, or support, a qualified healthcare professional can talk through your concerns and possible next steps.', 'You can bring examples from everyday life and ask what an assessment or support options would involve.'],
        footer: 'This collection is educational and does not replace an assessment or professional advice.',
      },
    ],
  },
];

const DIRECT_LESSONS = {
  safeSpace: {
    title: 'Stress Relief: Safe Space Visualization',
    slides: [
      {
        title: 'Stress Relief: Safe Space Visualization',
        icon: 'leaf-outline',
        paragraphs: [
          'Sometimes, the world around you can feel overwhelming. In this exercise, you’ll create a “safe space”—a real or completely imagined haven where you feel comfortable.',
          'Your safe space can be a place you know, a place you invent, or a simple image that feels calm. You are in control of what you picture and how long you stay with it.',
          'Whenever life feels tense or stressful, you can return to this place in your mind if it feels helpful. If imagery does not feel comfortable, keep your eyes open and focus on something real around you. Let’s begin.',
        ],
      },
      {
        title: 'Picture Your Safe Space',
        paragraphs: [
          'Close your eyes if that feels comfortable, or let your gaze rest on one spot. Imagine a place where you feel calm and comfortable. It can be somewhere you know, a spot from your imagination, or a mix of both.',
          'Notice where you are: indoors or outdoors, familiar or completely new, alone or with someone you trust. There is no right answer, and you can change the picture at any time.',
          'You can’t go wrong. This space is yours, and yours only. Take a slow moment to settle into the image before moving on.',
        ],
      },
      {
        title: 'Bring It to Life with Your Senses',
        paragraphs: ['Now, start bringing your safe space to life by noticing what’s happening around you. You do not have to imagine every detail. Pick the parts that come easily, and leave the rest blank.'],
      },
      {
        title: 'What do you see?',
        paragraphs: ['Look around you. Notice the colors, the shapes, and everything that you see in the space you’re in.', 'Is the light bright or soft? Are there trees, windows, water, familiar objects, or open space? Let the details appear at their own pace.'],
      },
      {
        title: 'What do you hear?',
        paragraphs: ['Is there music playing, birdsong, or something softer — like distant wind? Maybe it’s just quiet, peaceful silence.', 'Notice whether the sounds are close or far away. You can choose a sound that feels comforting, or picture a quiet space with no particular sound at all.'],
      },
      {
        title: 'What do you smell and feel?',
        paragraphs: ['Are there any scents or aromas in the air — fresh, familiar, or faint? Is the air warm or cool? Can you feel any textures? Do you feel a light breeze?', 'Notice what your body is resting on and whether the space feels open or sheltered. You can skip any detail that does not feel comfortable to imagine.'],
      },
      {
        title: 'If you’d like, write a few lines about your safe space.',
        journal: true,
        paragraphs: ['There is no need to write a lot. A few words can help you remember what felt comforting. You can also leave this blank and continue.'],
        hint: 'You can start with: “The part of my safe space I want to remember is…”',
      },
    ],
  },
  breathing: {
    title: 'Breathing',
    slides: [
      { title: 'Breathing', icon: 'leaf-outline', paragraphs: ['Take a quiet moment to notice your breath. There is nothing you need to change yet.', 'Sit, stand, or lie in a position that feels comfortable. Let your shoulders and jaw soften if that feels natural. Keep your breathing gentle; there is no need to take a very deep breath.'] },
      { title: 'Breathe in, then breathe out', paragraphs: ['Let your breath flow as comfortably as it can. If it feels okay, breathe in through your nose and out through your mouth.', 'You can quietly count from one to five as you breathe in, then from one to five as you breathe out. If counting feels awkward, skip it and follow your own natural rhythm.'] },
      { title: 'Stay with a comfortable rhythm', paragraphs: ['Continue for a few rounds. Keep the breath easy and unforced; you do not need to hold your breath or reach a particular count.', 'If you feel dizzy, light-headed, or uncomfortable, stop the exercise and return to your normal breathing. You can open your eyes, change position, or finish early.'] },
      { title: 'Notice how you feel', paragraphs: ['Let your breathing return to its usual pace. Notice one thing you can feel in your body and one thing you can see around you.', 'This exercise may feel useful for some people and not for others. You can repeat it later if it feels comfortable, or choose another way to pause.'] },
    ],
  },
  meditation: {
    title: 'Meditation',
    slides: [
      { title: 'Meditation', icon: 'body-outline', paragraphs: ['Find a comfortable position and let your hands rest easily. You can sit, stand, or lie down. Keep your eyes open or gently close them—whichever feels better.', 'Choose a simple focus: the feeling of your feet, a sound nearby, or the natural rhythm of your breathing.'] },
      { title: 'Notice this moment', paragraphs: ['Pay attention to one thing you can hear, one thing you can feel, and the natural rhythm of your breath. You do not have to change anything you notice.', 'If your mind wanders, that is normal. When you notice it, gently bring your attention back to your chosen focus without judging yourself.'] },
      { title: 'Let thoughts come and go', paragraphs: ['Thoughts, sounds, and feelings may appear while you sit. You can notice them briefly, then return to your chosen focus when you are ready.', 'If focusing inward feels uncomfortable, open your eyes and pay attention to an object in the room. You can stop at any time.'] },
      { title: 'Finish gently', paragraphs: ['Notice the support beneath you and take in the space around you. Move your hands or feet when you feel ready.', 'There is no special result you need to reach. A short pause is enough; you can decide whether you would like to try again another time.'] },
    ],
  },
  sustainability: {
    title: 'On Sustainability',
    slides: [
      { title: 'On Sustainability', icon: 'leaf-outline', paragraphs: ['Sustainability is about making choices that can be maintained over time while considering their effects on people and the environment.', 'In health and self-care, there is no single choice that works for everyone. Comfort, access, cost, safety, and personal preference all matter.'] },
      { title: 'Start with what you use', paragraphs: ['Notice the products and routines you use most often. Is there one item you could reuse, refill, repair, or replace less often without making your day harder?', 'Small changes are easier to keep when they fit your real life. You do not have to change everything at once.'] },
      { title: 'Choose what works for you', paragraphs: ['A sustainable choice should also be practical and comfortable for you. Reusable options may suit some people; single-use options may be more accessible, convenient, or appropriate for others.', 'Pick one change that feels realistic. If it stops working for you, it is okay to adjust your plan.'] },
      { title: 'Make it a lasting habit', paragraphs: ['Connect your new choice to a routine you already have, such as shopping, packing a bag, or preparing for the week.', 'After trying it for a while, ask yourself: Was it easy to keep up? Did it meet my needs? What would make it simpler next time?'] },
    ],
  },
  nightmareJournal: {
    title: 'Nightmare Recovery Journal',
    slides: [
      {
        title: 'Nightmare Recovery Journal',
        icon: 'moon-outline',
        paragraphs: [
          'This journal offers a quiet space to reflect on a nightmare and write down what you remember, at your own pace.',
          'We’ll guide you through a reflection on recurring themes, emotions, and dream details. At the end, there is an optional imagery exercise.',
          'You can skip any question or stop at any time. If reflecting on a nightmare feels overwhelming, pause and consider reaching out to someone you trust or a qualified mental-health professional.',
        ],
      },
      {
        title: 'Describe your dream',
        type: 'journal',
        prompt: 'Take a moment to describe your nightmare in detail. Writing it down can help you reflect on the experience and what you remember.',
        hint: 'Start with one detail you remember: where you were, what was happening, or what you noticed first.',
        placeholder: 'Start writing...',
      },
      {
        title: 'How intense were the emotions you experienced during your nightmare?',
        type: 'rating',
      },
      {
        title: 'Did you notice any recurring themes or elements in your nightmare? If so, please describe them.',
        type: 'journal',
        hint: 'You might note a place, person, event, image, or repeated feeling. It is also okay if nothing stands out.',
        placeholder: 'Start writing...',
      },
      {
        title: 'List the specific emotions you felt during your nightmare.',
        type: 'journal',
        prompt: 'For example, fear, sadness, anger, or confusion. Use your own words, or leave this blank if you prefer.',
        hint: 'You can write a few words, a sentence, or skip this prompt.',
        placeholder: 'Start writing...',
      },
      {
        title: 'An optional imagery exercise',
        paragraphs: [
          'If it feels right, imagine a gentler or more reassuring alternative to one part of the dream. You can change the setting, introduce a source of help, or picture the scene ending in a way that feels safer to you.',
          'You do not need to revisit details that feel upsetting. You can skip this page or stop the journal at any time.',
          'This self-guided reflection is not therapy. If nightmares are frequent, distressing, or connected to trauma, a qualified mental-health professional can discuss support options with you.',
        ],
      },
      {
        title: 'Congratulations!',
        paragraphs: [
          'You’ve completed the Nightmare Recovery Journal.',
          'You took time to reflect on what you remember. You can return to your notes later, or leave them here and move on with your day.',
          'Keep caring for yourself, and reach out for support if you need it.',
        ],
      },
    ],
  },
};

const makeCheckInSlides = (questions) => questions.map(([title, prompt, hint]) => ({
  title,
  type: 'journal',
  prompt,
  hint,
  placeholder: 'Start writing...',
}));

DIRECT_LESSONS.morningPreparation = {
  title: 'Morning Preparation',
  slides: makeCheckInSlides([
    ['How are you arriving to today?', 'Take a moment to notice how you feel as the day begins.', 'You might describe your mood, energy, or anything on your mind.'],
    ['What matters most today?', 'What is one thing you would like to give your attention to today?', 'It can be a task, a person, or simply taking care of yourself.'],
    ['What could make today easier?', 'Is there anything you can prepare, ask for, or adjust to support yourself?', 'Small practical supports count.'],
    ['What do you need more of today?', 'Consider what would help you feel supported through the day.', 'You might need rest, focus, connection, flexibility, or something else.'],
    ['Choose an intention for today', 'What is one gentle intention you want to carry into the day?', 'Keep it realistic and use your own words.'],
  ]),
};

DIRECT_LESSONS.middayPause = {
  title: 'Midday Pause',
  slides: makeCheckInSlides([
    ['How are you feeling right now?', 'Pause and check in with yourself in this moment.', 'Notice your mood, energy, or any sensations you want to name.'],
    ['What has been taking your attention?', 'What has felt most present or demanding so far today?', 'You can write a few words or leave this blank.'],
    ['What is going well?', 'Is there one thing, however small, that has felt okay or helpful today?', 'It does not need to be a major accomplishment.'],
    ['What is one next step?', 'What would feel useful to focus on for the rest of today?', 'Choose a small, manageable step if that helps.'],
  ]),
};

DIRECT_LESSONS.eveningReflection = {
  title: 'Evening Reflection',
  slides: makeCheckInSlides([
    ['What stands out from today?', 'Recall a moment or detail from your day that you want to remember.', 'It can be ordinary, meaningful, difficult, or pleasant.'],
    ['How did you feel through the day?', 'What emotions showed up for you today?', 'Name them in whatever way feels natural.'],
    ['What took effort today?', 'Was there anything that felt challenging or used more energy than expected?', 'You do not need to solve it tonight.'],
    ['What supported you?', 'What helped you get through the day or feel a little more settled?', 'This could be a person, a routine, or a moment of rest.'],
    ['What are you glad you did?', 'Name one thing you did today that you appreciate about yourself.', 'Small things count, including getting through a hard moment.'],
    ['What can wait until tomorrow?', 'Is there anything you can set down for tonight?', 'Write a reminder if you want to return to it later.'],
    ['What would help you close the day?', 'What is one small thing you would like to do before resting?', 'Choose something that feels kind and realistic for you.'],
  ]),
};

const makeChapter = (title, description, icon = 'book-outline') => ({
  title,
  description,
  icon,
  slides: [{ title, paragraphs: [description] }],
});

const COLLECTION_CATALOG = [
  {
    id: 'stoicism', title: 'Introduction to Stoicism', chapterCount: 4, icon: 'feather',
    description: 'Explore practical ideas about values, perspective, and responding thoughtfully to everyday challenges.',
    chapters: [
      makeChapter('A Stoic starting point', 'An introduction to the ideas and history behind Stoic philosophy.'),
      makeChapter('What is in your control?', 'Separate the choices you can make from events you cannot control.'),
      makeChapter('Values in daily life', 'Use your values to guide decisions and everyday actions.'),
      makeChapter('A moment to reflect', 'Review an experience and consider what you might carry forward.'),
    ],
  },
  {
    id: 'journaling', title: 'Introduction to Journaling', chapterCount: 4, icon: 'feather',
    description: 'Build a gentle writing practice for noticing experiences, thoughts, and moments that matter to you.',
    chapters: [
      makeChapter('A place to begin', 'Choose a format and a pace that make writing feel approachable.'),
      makeChapter('Notice your day', 'Capture a moment, detail, or experience from today.'),
      makeChapter('Name what you feel', 'Use your own words to describe thoughts and emotions.'),
      makeChapter('Look back with care', 'Reflect on what you have written without judging yourself.'),
    ],
  },
  {
    id: 'good-life', title: 'On Good Life', chapterCount: 4, icon: 'flower-outline',
    description: 'Reflect on well-being, relationships, meaningful routines, and the things that help life feel fulfilling.',
    chapters: [
      makeChapter('What matters to you?', 'Notice the people, activities, and values that feel meaningful.'),
      makeChapter('Care for your energy', 'Consider which routines support rest, connection, and everyday needs.'),
      makeChapter('Make room for joy', 'Look for small moments that bring interest, enjoyment, or calm.'),
      makeChapter('Your next small step', 'Choose one realistic action that fits your life right now.'),
    ],
  },
  {
    id: 'sleep', title: 'On Sleep', chapterCount: 6, icon: 'moon',
    description: 'Learn about sleep routines, winding down, and ways to notice patterns in your rest.',
    chapters: [
      makeChapter('Getting to know your sleep', 'Notice your usual sleep and waking patterns.'),
      makeChapter('Build a wind-down routine', 'Explore calming activities that help mark the transition to rest.'),
      makeChapter('Your sleep environment', 'Consider light, sound, temperature, and comfort in your room.'),
      makeChapter('Daytime habits and rest', 'Reflect on how daily routines connect with your sleep schedule.'),
      makeChapter('When nights are difficult', 'Consider gentle ways to respond when sleep does not come easily.'),
      makeChapter('Review what helps', 'Look back at your observations and keep the routines that suit you.'),
    ],
  },
  {
    id: 'adhd', title: 'On ADHD', chapterCount: 5, icon: 'feather',
    description: 'A practical introduction to attention, organization, daily routines, and support options.',
    chapters: [
      makeChapter('ADHD basics', 'Learn broad terms used to describe ADHD and attention-related experiences.'),
      makeChapter('Attention and focus', 'Notice how focus may shift across activities and environments.'),
      makeChapter('Planning and routines', 'Explore tools that can make tasks easier to start and follow.'),
      makeChapter('Strengths and support', 'Consider individual strengths, needs, and useful supports.'),
      makeChapter('Finding professional guidance', 'Learn where to take questions about assessment and support.'),
    ],
  },
  {
    id: 'less', title: 'On Less', chapterCount: 6, icon: 'feather',
    description: 'Create more space for what matters by reflecting on habits, priorities, and everyday choices.',
    chapters: [
      makeChapter('Notice what fills your day', 'Take stock of routines and commitments without judging them.'),
      makeChapter('Find your priorities', 'Identify what deserves your attention at this point in your life.'),
      makeChapter('Make one thing simpler', 'Choose a small task or routine to make easier.'),
      makeChapter('Set a kind boundary', 'Consider where a clear boundary could protect time or energy.'),
      makeChapter('Leave room to rest', 'Make space for pauses and recovery in your routine.'),
      makeChapter('Keep what works', 'Review changes and choose which ones are worth continuing.'),
    ],
  },
  {
    id: 'asd', title: 'On ASD', chapterCount: 5, icon: 'feather',
    description: 'A clear, practical look at autism, sensory experiences, daily life, and different strengths.',
    chapters: CHAPTERS,
  },
];

function ChapterCard({ chapter, index, locked, width, onPress, palette }) {
  return (
    <TouchableOpacity
      accessibilityRole="button"
      accessibilityState={{ disabled: locked }}
      activeOpacity={locked ? 1 : 0.86}
      disabled={locked}
      onPress={onPress}
      style={{
        width,
        height: Math.min(width * 1.04, 520),
        borderRadius: 32,
        padding: 26,
        paddingTop: 22,
        backgroundColor: palette.card,
        justifyContent: 'space-between',
        opacity: locked ? 0.86 : 1,
      }}
    >
      <View style={{ flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center' }}>
        <View />
        {locked ? <Ionicons name="lock-closed" size={16} color="#B8B9BC" /> : <Text style={{ color: '#737479', fontSize: 15, fontWeight: '800', letterSpacing: 1.2 }}>{String(index + 1).padStart(2, '0')}</Text>}
      </View>
      <View>
        <Text style={{ color: palette.ink, fontSize: 23, lineHeight: 29, fontWeight: '800', marginBottom: 12 }}>{chapter.title}</Text>
        <Text style={{ color: palette.ink, fontSize: 16, lineHeight: 26 }}>{chapter.description}</Text>
      </View>
      <View style={{ alignItems: 'center' }}>
        <View style={{ minWidth: 92, paddingHorizontal: 26, height: 58, borderRadius: 32, backgroundColor: locked ? palette.mutedSurface : palette.ink, alignItems: 'center', justifyContent: 'center' }}>
          <Text style={{ color: locked ? palette.mutedText : palette.onInk, fontSize: 15, fontWeight: '700' }}>{locked ? 'Locked' : 'Begin'}</Text>
        </View>
      </View>
    </TouchableOpacity>
  );
}

function RatingSlider({ value, onChange, trackColor, thumbColor, mutedText = '#77787C' }) {
  const [trackWidth, setTrackWidth] = useState(0);
  const updateFromX = (x) => {
    if (!trackWidth) return;
    onChange(Math.round(Math.max(0, Math.min(1, x / trackWidth)) * 100));
  };
  return (
    <>
      <View
        accessibilityRole="adjustable"
        accessibilityLabel="Emotional intensity"
        accessibilityValue={{ min: 0, max: 100, now: value }}
        accessibilityActions={[{ name: 'increment' }, { name: 'decrement' }]}
        onAccessibilityAction={(event) => onChange(Math.max(0, Math.min(100, value + (event.nativeEvent.actionName === 'increment' ? 5 : -5))))}
        onLayout={(event) => setTrackWidth(event.nativeEvent.layout.width)}
        onStartShouldSetResponder={() => true}
        onMoveShouldSetResponder={() => true}
        onResponderGrant={(event) => updateFromX(event.nativeEvent.locationX)}
        onResponderMove={(event) => updateFromX(event.nativeEvent.locationX)}
        style={{ height: 46, justifyContent: 'center', marginHorizontal: 4, marginTop: 22 }}
      >
          <View style={{ height: 4, borderRadius: 3, backgroundColor: trackColor, overflow: 'visible' }}>
          <View style={{ width: `${value}%`, height: 4, borderRadius: 3, backgroundColor: thumbColor }} />
        </View>
        <View style={{ position: 'absolute', left: `${value}%`, top: 11, width: 24, height: 24, borderRadius: 12, backgroundColor: thumbColor, transform: [{ translateX: -12 }] }} />
      </View>
      <View style={{ flexDirection: 'row', justifyContent: 'space-between', marginTop: 10 }}>
        <Text style={{ color: mutedText, fontSize: 15 }}>Low</Text>
        <Text style={{ color: mutedText, fontSize: 15 }}>High</Text>
      </View>
    </>
  );
}

export default function LessonCollectionFlow({
  visible,
  onClose,
  initialCompleted = [],
  onChapterComplete,
  exerciseKey = null,
  initialScreen = 'collection',
  initialCollectionId = 'asd',
}) {
  const { width, height } = useWindowDimensions();
  const insets = useSafeAreaInsets();
  const { isDarkMode, theme } = useTheme();
  const palette = {
    page: theme.background,
    ink: theme.textPrimary,
    body: theme.textSecondary,
    card: theme.card,
    border: theme.cardBorder,
    divider: theme.divider,
    mutedText: theme.textMuted,
    mutedSurface: theme.subtleSurface,
    onInk: '#FFFFFF',
    collectionCard: isDarkMode ? theme.card : '#171717',
    collectionText: '#F4F4F4',
    collectionMuted: '#929292',
    iconSurface: isDarkMode ? theme.subtleSurface : '#E9E9EB',
    track: isDarkMode ? '#484848' : '#D6D7DA',
    subdued: isDarkMode ? '#858585' : '#77787C',
    softBorder: isDarkMode ? '#3A3A3A' : '#D7D8DB',
    completionSurface: isDarkMode ? '#202020' : '#E9E9EB',
    handle: isDarkMode ? '#555555' : '#B8B8BA',
  };
  const PAGE = palette.page;
  const INK = palette.ink;
  const BODY = palette.body;
  const WHITE = palette.onInk;
  const actionBackground = isDarkMode ? theme.card : '#000000';
  const actionForeground = '#FFFFFF';
  const [screen, setScreen] = useState('collection');
  const [chapterIndex, setChapterIndex] = useState(0);
  const [slideIndex, setSlideIndex] = useState(0);
  const [completed, setCompleted] = useState(initialCompleted);
  const [activeCollectionId, setActiveCollectionId] = useState(initialCollectionId);
  const [cameFromDirectory, setCameFromDirectory] = useState(false);
  const [rating, setRating] = useState(null);
  const [answers, setAnswers] = useState({});
  const [ratings, setRatings] = useState({});
  const [images, setImages] = useState({});
  const [largeText, setLargeText] = useState(false);
  const [showHint, setShowHint] = useState(false);
  const directLesson = exerciseKey ? DIRECT_LESSONS[exerciseKey] : null;
  const activeCollection = COLLECTION_CATALOG.find((item) => item.id === activeCollectionId) || COLLECTION_CATALOG[6];
  const activeChapters = activeCollection.chapters;
  const chapter = directLesson || activeChapters[chapterIndex];
  const slide = chapter?.slides[slideIndex];
  const answerKey = `${exerciseKey || `chapter-${chapterIndex}`}-${slideIndex}`;
  const cardWidth = Math.min(width - 68, 480);
  const contentWidth = Math.min(width - 52, 620);
  const progress = useMemo(() => (
    chapter?.slides?.length ? (slideIndex + 1) / chapter.slides.length : 0
  ), [chapter, slideIndex]);

  useLayoutEffect(() => {
    if (visible) {
      setScreen(exerciseKey ? 'lesson' : initialScreen);
      setChapterIndex(0);
      setSlideIndex(0);
      setRating(null);
      setCompleted(initialCompleted);
      setActiveCollectionId(initialCollectionId);
      setCameFromDirectory(false);
      setAnswers({});
      setRatings({});
      setImages({});
      setLargeText(false);
      setShowHint(false);
    }
  }, [visible, exerciseKey, initialScreen, initialCollectionId]);

  const beginChapter = (index) => {
    setChapterIndex(index);
    setSlideIndex(0);
    setScreen('lesson');
  };

  const selectJournalImage = async () => {
    try {
      const result = await ImagePicker.launchImageLibraryAsync({
        mediaTypes: ['images'],
        allowsEditing: true,
        quality: 0.8,
      });
      if (!result.canceled && result.assets?.[0]?.uri) {
        setImages((current) => ({ ...current, [answerKey]: result.assets[0].uri }));
      }
    } catch (_) {}
  };

  const advance = () => {
    if (slideIndex < chapter.slides.length - 1) {
      setSlideIndex((current) => current + 1);
      return;
    }
    if (directLesson) {
      setRating(null);
      setScreen('complete');
      return;
    }
    if (!completed.includes(chapterIndex)) {
      const nextCompleted = [...completed, chapterIndex];
      setCompleted(nextCompleted);
      if (activeCollectionId === 'asd') onChapterComplete?.(nextCompleted);
    }
    setRating(null);
    setScreen('complete');
  };

  const goBack = () => {
    if (screen === 'lesson') {
      if (slideIndex > 0) setSlideIndex((current) => current - 1);
      else if (directLesson) onClose?.();
      else setScreen('collection');
    } else if (screen === 'complete') {
      if (directLesson) onClose?.();
      else setScreen('collection');
    } else if (screen === 'collection' && cameFromDirectory) {
      setScreen('directory');
    } else if (screen === 'directory') {
      onClose?.();
    } else {
      onClose?.();
    }
  };

  const renderHeader = () => (
    <View style={{ paddingTop: Math.max(insets.top, 18), paddingHorizontal: 24, flexDirection: 'row', alignItems: 'center', gap: 22 }}>
      <TouchableOpacity onPress={goBack} accessibilityRole="button" accessibilityLabel="Go back" hitSlop={10} style={{ width: 32, height: 38, alignItems: 'center', justifyContent: 'center' }}>
        <Ionicons name="chevron-back" size={24} color={INK} />
      </TouchableOpacity>
      {screen === 'collection' || screen === 'directory' || screen === 'complete' ? <View style={{ flex: 1 }} /> : (
        <View style={{ flex: 1, height: 3, borderRadius: 2, backgroundColor: palette.track, overflow: 'hidden' }}>
          <View style={{ width: `${progress * 100}%`, height: '100%', backgroundColor: INK }} />
        </View>
      )}
      {screen === 'collection' || screen === 'directory' ? <View style={{ width: 32 }} /> : (
        <TouchableOpacity onPress={onClose} accessibilityRole="button" accessibilityLabel="Close lesson" hitSlop={10} style={{ width: 32, height: 38, alignItems: 'center', justifyContent: 'center' }}>
          <Ionicons name="close" size={24} color={INK} />
        </TouchableOpacity>
      )}
    </View>
  );

  const renderCollection = () => (
    <ScrollView showsVerticalScrollIndicator={false} contentContainerStyle={{ paddingBottom: Math.max(insets.bottom, 18) + 16 }}>
      <View style={{ alignItems: 'center', paddingHorizontal: 40, paddingTop: Math.max(12, height * 0.03) }}>
        <Text style={{ color: palette.mutedText, fontSize: 12, letterSpacing: 4, fontWeight: '800' }}>COLLECTION</Text>
        <Text style={{ color: INK, fontSize: 28, fontWeight: '800', marginTop: 8 }}>{activeCollection.title}</Text>
        <Text style={{ color: INK, textAlign: 'center', fontSize: 17, lineHeight: 27, marginTop: 30 }}>
          {activeCollection.description}
        </Text>
        {activeCollectionId === 'asd' ? <Text style={{ color: INK, textAlign: 'center', fontSize: 17, lineHeight: 27, marginTop: 26 }}>It’s not meant for diagnosis or to replace professional advice; if you have questions about autism, consult a qualified healthcare provider.</Text> : null}
      </View>
      <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={{ paddingHorizontal: 34, gap: 10, paddingTop: 34 }}>
        {activeChapters.map((item, index) => (
          <ChapterCard
            key={item.title}
            chapter={item}
            index={index}
            width={cardWidth}
            locked={index > 0 && !completed.includes(index - 1)}
            onPress={() => beginChapter(index)}
            palette={palette}
          />
        ))}
      </ScrollView>
    </ScrollView>
  );

  const renderDirectory = () => (
    <ScrollView showsVerticalScrollIndicator={false} contentContainerStyle={{ width: '100%', maxWidth: 620, alignSelf: 'center', paddingHorizontal: 26, paddingTop: Math.max(28, height * 0.075), paddingBottom: Math.max(insets.bottom, 18) + 28 }}>
      <Text style={{ color: INK, fontSize: 36, fontWeight: '900', letterSpacing: -1, textAlign: 'center' }}>collections.</Text>
      <Text style={{ color: palette.mutedText, fontSize: 16, lineHeight: 25, textAlign: 'center', marginTop: 8, marginBottom: 36, paddingHorizontal: 20 }}>
        Lessons on essential life topics — designed to inspire reflection and personal growth.
      </Text>
      <View style={{ gap: 8 }}>
        {COLLECTION_CATALOG.map((item) => {
          const itemProgress = item.id === 'asd' ? Math.round((completed.length / item.chapterCount) * 100) : 0;
          const rowWidth = Math.min(width - 52, 568);
          return (
            <TouchableOpacity
              key={item.id}
              onPress={() => {
                setActiveCollectionId(item.id);
                setCompleted(item.id === 'asd' ? initialCompleted : []);
                setChapterIndex(0);
                setCameFromDirectory(true);
                setScreen('collection');
              }}
              activeOpacity={0.86}
              style={{ width: '100%', height: Math.min(rowWidth * 0.5, 284), borderRadius: 27, backgroundColor: palette.collectionCard, overflow: 'hidden', flexDirection: 'row', alignItems: 'center' }}
            >
              <View style={{ width: '30%', height: '100%', justifyContent: 'center', alignItems: 'center' }}>
                {item.icon === 'feather' ? <Feather name="feather" size={58} color={palette.collectionText} /> : <Ionicons name={item.icon} size={58} color={palette.collectionText} />}
              </View>
              <View style={{ flex: 1, paddingHorizontal: 18, alignItems: 'center' }}>
                <Text numberOfLines={2} style={{ color: palette.collectionText, fontSize: 16, fontWeight: '800', lineHeight: 23, textAlign: 'center' }}>{item.title}</Text>
                <Text style={{ color: palette.collectionMuted, fontSize: 14, fontWeight: '700', marginTop: 5 }}>{item.chapterCount} chapters</Text>
                <View style={{ height: 6, width: '100%', borderRadius: 4, backgroundColor: '#4B4B4B', marginTop: 26, overflow: 'hidden' }}>
                  <View style={{ width: `${itemProgress}%`, height: '100%', borderRadius: 4, backgroundColor: '#E5E5E5' }} />
                </View>
              </View>
            </TouchableOpacity>
          );
        })}
      </View>
    </ScrollView>
  );

  const renderLesson = () => (
    <>
      <ScrollView showsVerticalScrollIndicator={false} contentContainerStyle={{ paddingHorizontal: 26, paddingTop: slide?.quote ? 0 : Math.max(24, height * 0.06), paddingBottom: 130 }}>
        <View style={{ width: contentWidth, maxWidth: '100%', alignSelf: 'center' }}>
          {slide?.icon ? (
            Array.isArray(slide.icon) ? (
              <View style={{ height: 210, flexDirection: 'row', alignItems: 'center', justifyContent: 'center', marginBottom: 20 }}>
                {slide.icon.map((icon, index) => (
                  <View key={`${icon}-${index}`} style={{ width: 116, height: 150, alignItems: 'center', justifyContent: 'center' }}>
                    <Ionicons name="person" size={130} color={INK} />
                    <View style={{ position: 'absolute', width: 62, height: 62, borderRadius: 31, backgroundColor: PAGE, alignItems: 'center', justifyContent: 'center' }}>
                      <Ionicons name={icon} size={34} color={INK} />
                    </View>
                  </View>
                ))}
              </View>
            ) : (
              <View style={{ height: 210, alignItems: 'center', justifyContent: 'center', marginBottom: 18 }}>
                <Ionicons name={slide.icon} size={146} color={INK} />
              </View>
            )
          ) : null}

          {slide?.type === 'rating' ? (
            <View style={{ minHeight: height * 0.62, justifyContent: 'center', paddingHorizontal: 16 }}>
              <Text style={{ color: INK, fontSize: 31, lineHeight: 42, fontWeight: '800', textAlign: 'center' }}>{slide.title}</Text>
              <RatingSlider
                value={ratings[answerKey] ?? 50}
                onChange={(value) => setRatings((current) => ({ ...current, [answerKey]: value }))}
                trackColor={palette.track}
                thumbColor={INK}
                mutedText={palette.subdued}
              />
            </View>
          ) : slide?.quote ? (
            <View style={{ minHeight: height * 0.82, justifyContent: 'center', paddingHorizontal: 30 }}>
              <Text style={{ color: INK, fontSize: 18, lineHeight: 28 }}>{slide.quote}</Text>
                <Text style={{ color: palette.subdued, fontSize: 16, lineHeight: 25, marginTop: 24 }}>—{slide.attribution}</Text>
            </View>
          ) : slide?.type === 'journal' || slide?.journal ? (
            <>
              <Text style={{ color: INK, fontSize: 25, lineHeight: 33, fontWeight: '800', marginBottom: 18 }}>{slide.title}</Text>
              {(slide?.paragraphs || []).map((paragraph, index) => (
                <Text key={`journal-intro-${index}`} style={{ color: BODY, fontSize: 16, lineHeight: 27, marginBottom: 18 }}>{paragraph}</Text>
              ))}
              {slide.prompt || slide.journal ? (
                <View style={{ borderLeftWidth: 2, borderLeftColor: palette.border, paddingLeft: 16, paddingVertical: 2 }}>
                  <Text style={{ color: palette.subdued, fontSize: 16, lineHeight: 27 }}>{slide.prompt || 'What do you want to remember most about your safe space? What did you notice about yourself while you were there? How did it feel to be in that place? This is a note just for you.'}</Text>
                </View>
              ) : null}
              {showHint && slide.hint ? <Text style={{ color: palette.subdued, fontSize: 15, lineHeight: 23, marginTop: 16 }}>{slide.hint}</Text> : null}
              {images[answerKey] ? <Image source={{ uri: images[answerKey] }} resizeMode="cover" style={{ width: 120, height: 90, borderRadius: 12, marginTop: 18 }} /> : null}
              <TextInput
                value={answers[answerKey] || ''}
                onChangeText={(value) => setAnswers((current) => ({ ...current, [answerKey]: value }))}
                multiline
                textAlignVertical="top"
                placeholder={slide.placeholder || 'Start writing...'}
                placeholderTextColor={palette.subdued}
                style={{ color: INK, fontSize: largeText ? 20 : 16, lineHeight: largeText ? 31 : 25, minHeight: 220, marginTop: 20, padding: 0 }}
              />
            </>
          ) : (
            <>
              <Text style={{ color: INK, fontSize: 25, lineHeight: 33, fontWeight: '800', marginBottom: 18 }}>{slide?.title}</Text>
              {(slide?.paragraphs || []).map((paragraph, index) => (
                <Text key={`p-${index}`} style={{ color: BODY, fontSize: 16, lineHeight: 27, marginBottom: 24 }}>{paragraph}</Text>
              ))}
              {slide?.bullets?.map(([lead, detail]) => (
                <View key={lead} style={{ flexDirection: 'row', alignItems: 'flex-start', paddingLeft: 18, marginBottom: 7 }}>
                  <Text style={{ color: BODY, fontSize: 16, lineHeight: 27, marginRight: 12 }}>•</Text>
                  <Text style={{ flex: 1, color: BODY, fontSize: 16, lineHeight: 27 }}><Text style={{ fontWeight: '800', color: INK }}>{lead}: </Text>{detail}</Text>
                </View>
              ))}
            </>
          )}
          {slide?.footer ? <Text style={{ color: palette.subdued, fontSize: 13, lineHeight: 21, marginTop: 22 }}>{slide.footer}</Text> : null}
        </View>
      </ScrollView>
      <View style={{ position: 'absolute', left: 24, right: 24, bottom: Math.max(insets.bottom, 18) + 16, flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between' }}>
        {slide?.type === 'journal' || slide?.journal ? (
          <View style={{ flexDirection: 'row', gap: 10 }}>
            <TouchableOpacity onPress={selectJournalImage} accessibilityRole="button" accessibilityLabel="Add an image" style={{ width: 50, height: 50, borderRadius: 25, borderWidth: 1, borderColor: palette.softBorder, alignItems: 'center', justifyContent: 'center' }}>
              <Ionicons name="image-outline" size={21} color={INK} />
            </TouchableOpacity>
            <TouchableOpacity onPress={() => setLargeText((value) => !value)} accessibilityRole="button" accessibilityLabel="Toggle larger text" style={{ width: 50, height: 50, borderRadius: 25, borderWidth: 1, borderColor: palette.softBorder, alignItems: 'center', justifyContent: 'center' }}>
              <Text style={{ color: INK, fontSize: 17, fontWeight: '800' }}>Aa</Text>
            </TouchableOpacity>
          </View>
        ) : <View />}
        <View style={{ flexDirection: 'row', alignItems: 'center', gap: 10 }}>
          {slide?.type === 'journal' || slide?.journal ? (
            <TouchableOpacity onPress={() => setShowHint((value) => !value)} accessibilityRole="button" accessibilityLabel="Show a writing prompt" style={{ width: 50, height: 50, borderRadius: 25, backgroundColor: palette.card, alignItems: 'center', justifyContent: 'center' }}>
              <Ionicons name="sparkles" size={21} color="#9C8BB8" />
            </TouchableOpacity>
          ) : null}
          <TouchableOpacity onPress={advance} accessibilityRole="button" accessibilityLabel={slideIndex === chapter.slides.length - 1 ? directLesson ? 'Complete exercise' : 'Complete lesson' : 'Next lesson page'} activeOpacity={0.88} style={{ width: 56, height: 56, borderRadius: 28, backgroundColor: actionBackground, alignItems: 'center', justifyContent: 'center' }}>
            <Ionicons name="chevron-forward" size={23} color={actionForeground} />
          </TouchableOpacity>
        </View>
      </View>
    </>
  );

  const renderComplete = () => (
    <View style={{ flex: 1, justifyContent: 'center', alignItems: 'center', paddingHorizontal: 24, paddingBottom: 290 }}>
      <View style={{ width: 58, height: 82, backgroundColor: INK, alignItems: 'center', justifyContent: 'center', marginBottom: 16 }}>
        <Ionicons name="leaf-outline" size={38} color={WHITE} />
      </View>
      <Text style={{ color: INK, fontSize: 34, fontWeight: '900', letterSpacing: -0.7 }}>Good job!</Text>
        <Text style={{ color: INK, fontSize: 16, lineHeight: 25, textAlign: 'center', marginTop: 12 }}>
        {directLesson ? `You’ve completed ${directLesson.title}.` : chapterIndex === 0 ? `You’ve completed the first part of the ${activeCollection.title} collection.` : `You’ve completed “${chapter.title}” in the ${activeCollection.title} collection.`}
      </Text>

      <View style={{ position: 'absolute', bottom: 0, left: 0, right: 0, borderTopLeftRadius: 24, borderTopRightRadius: 24, backgroundColor: palette.completionSurface, paddingHorizontal: 24, paddingTop: 16, paddingBottom: Math.max(insets.bottom, 18) + 8, alignItems: 'center' }}>
        <View style={{ width: 34, height: 4, borderRadius: 3, backgroundColor: palette.handle, marginBottom: 20 }} />
        <Text style={{ color: INK, fontSize: 22, lineHeight: 30, fontWeight: '800', textAlign: 'center', maxWidth: 340 }}>{directLesson?.title === 'Stress Relief: Safe Space Visualization' || ['morningPreparation', 'middayPause', 'eveningReflection', 'nightmareJournal'].includes(exerciseKey) ? 'Did this journal feel helpful today?' : 'Did this lesson feel helpful today?'}</Text>
        <View style={{ width: '100%', maxWidth: 440, flexDirection: 'row', gap: 8, marginTop: 22 }}>
          {[
            { label: 'No', icon: 'ellipse-outline' },
            { label: 'A little', icon: 'contrast-outline' },
            { label: 'Yes', icon: 'ellipse' },
          ].map((option) => {
            const active = rating === option.label;
            return (
              <TouchableOpacity key={option.label} onPress={() => setRating(option.label)} activeOpacity={0.84} style={{ flex: 1, height: 142, borderRadius: 25, backgroundColor: palette.card, alignItems: 'center', justifyContent: 'center', borderWidth: active ? 2 : 0, borderColor: INK }}>
                <Ionicons name={option.icon} size={64} color={INK} />
                <Text style={{ color: INK, fontSize: 15, fontWeight: '700', marginTop: 15 }}>{option.label}</Text>
              </TouchableOpacity>
            );
          })}
        </View>
        <TouchableOpacity onPress={() => { if (rating && !directLesson) setScreen('collection'); else onClose?.(); }} activeOpacity={0.8} style={{ paddingVertical: 16, paddingHorizontal: 24, marginTop: 10 }}>
          <Text style={{ color: palette.subdued, fontSize: 15, fontWeight: '800' }}>{rating && !directLesson ? 'Finish' : 'Skip & Finish'}</Text>
        </TouchableOpacity>
      </View>
    </View>
  );

  return (
    <Modal visible={visible} animationType="slide" statusBarTranslucent onRequestClose={goBack}>
      <KeyboardAvoidingView style={{ flex: 1, backgroundColor: PAGE }} behavior={Platform.OS === 'ios' ? 'padding' : undefined}>
        <View style={{ flex: 1, backgroundColor: PAGE }}>
        <StatusBar barStyle={theme.statusBar} backgroundColor={PAGE} translucent />
        {renderHeader()}
        {screen === 'directory' ? renderDirectory() : screen === 'collection' ? renderCollection() : screen === 'lesson' ? renderLesson() : renderComplete()}
        </View>
      </KeyboardAvoidingView>
    </Modal>
  );
}
