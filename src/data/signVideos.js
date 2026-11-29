import goodMorning from "../assets/videos/Goodmorning.mp4";
import strongMan from "../assets/videos/strongman.mp4";
import goToWork from "../assets/videos/gotowork.mp4";
import helloComeHome from "../assets/videos/hellocometomyhome.mp4";
import woman from "../assets/videos/woman.mp4";
import sorry from "../assets/videos/sorry.mp4";
import dancePlease from "../assets/videos/danceplease.mp4";
import namasteVideo from "../assets/videos/namaste.mp4";
import helloVideo from "../assets/videos/hello.mp4";
import thankyouVideo from "../assets/videos/thankyou.mp4";
import powerVideo from "../assets/videos/power.mp4";
import happyVideo from "../assets/videos/happy.mp4";
import workVideo from "../assets/videos/work.mp4";

// Direct animated avatar video assets
export const baseSignVideos = {
    "good morning": goodMorning,
    "strong man": strongMan,
    "go to work": goToWork,
    "hello come to my home": helloComeHome,
    "woman": woman,
    "sorry": sorry,
    "dance please": dancePlease,
    "namaste": namasteVideo,
    "hello": helloVideo,
    "thank you": thankyouVideo,
    "power": powerVideo,
    "happy": happyVideo,
    "work": workVideo
};

// Comprehensive 50+ Vocabulary Dictionary with Natural Expressions and Multi-Language Synonyms
export const signVideos = {
    // 1. Namaste & Indian Greetings
    "namaste": namasteVideo,
    "namaskar": namasteVideo,
    "pranam": namasteVideo,
    "namaskaram": namasteVideo,
    "greeting": namasteVideo,
    "greetings": namasteVideo,
    "salaam": namasteVideo,

    // 2. Hello, Hi & Welcomes
    "hello": helloVideo,
    "hi": helloVideo,
    "hey": helloVideo,
    "hello there": helloVideo,
    "welcome": helloComeHome,
    "swagatam": helloComeHome,
    "hello come to my home": helloComeHome,
    "come home": helloComeHome,
    "come to my home": helloComeHome,
    "visit my home": helloComeHome,
    "welcome home": helloComeHome,
    "aao ghar": helloComeHome,
    "ghar aao": helloComeHome,

    // 3. Good Morning & Waking Up
    "good morning": goodMorning,
    "morning": goodMorning,
    "subah bakhair": goodMorning,
    "shubh prabhat": goodMorning,
    "good day": goodMorning,
    "wake up": goodMorning,
    "early morning": goodMorning,

    // 4. Thank You & Appreciation
    "thank you": thankyouVideo,
    "thankyou": thankyouVideo,
    "thanks": thankyouVideo,
    "many thanks": thankyouVideo,
    "dhanyawad": thankyouVideo,
    "shukriya": thankyouVideo,
    "gratitude": thankyouVideo,
    "appreciate it": thankyouVideo,

    // 5. Sorry, Apology & Regret
    "sorry": sorry,
    "apologies": sorry,
    "i am sorry": sorry,
    "im sorry": sorry,
    "forgive me": sorry,
    "my mistake": sorry,
    "excuse me": sorry,
    "maaf karna": sorry,
    "maafi": sorry,
    "pardon": sorry,

    // 6. Work, Office & Job
    "work": workVideo,
    "working": workVideo,
    "job": workVideo,
    "office": workVideo,
    "go to work": goToWork,
    "going to work": goToWork,
    "leave for work": goToWork,
    "duty": workVideo,
    "kaam": workVideo,
    "kaam par jao": goToWork,
    "business": workVideo,
    "shift": workVideo,

    // 7. Power, Strength & Fitness
    "power": powerVideo,
    "powerful": powerVideo,
    "strong": strongMan,
    "strong man": strongMan,
    "strength": powerVideo,
    "muscles": powerVideo,
    "fitness": powerVideo,
    "gym": powerVideo,
    "tough": powerVideo,
    "tagda": powerVideo,
    "taqatwar": powerVideo,
    "majboot": powerVideo,
    "energy": powerVideo,

    // 8. Happy, Joy & Celebration
    "happy": happyVideo,
    "happiness": happyVideo,
    "joy": happyVideo,
    "excited": happyVideo,
    "khush": happyVideo,
    "celebrate": happyVideo,
    "celebration": happyVideo,
    "party": happyVideo,
    "dance": dancePlease,
    "dancing": dancePlease,
    "dance please": dancePlease,
    "please dance": dancePlease,
    "nacho": dancePlease,
    "naach": dancePlease,
    "music dance": dancePlease,
    "happy dance": dancePlease,

    // 9. Woman, Lady & Family
    "woman": woman,
    "women": woman,
    "lady": woman,
    "female": woman,
    "girl": woman,
    "aurat": woman,
    "mahila": woman,
    "ladki": woman,
    "sister": woman,
    "mother": woman
};

// Categorized vocabulary for the UI suggested filters
export const signCategories = [
    {
        category: "Greetings & Polite",
        items: ["namaste", "hello", "good morning", "thank you", "sorry", "welcome"]
    },
    {
        category: "Daily Life & Work",
        items: ["work", "office", "go to work", "come home", "kaam", "duty"]
    },
    {
        category: "Emotions & Energy",
        items: ["happy", "dance please", "power", "strong man", "celebrate"]
    },
    {
        category: "People & Relations",
        items: ["woman", "lady", "girl", "strong man"]
    }
];