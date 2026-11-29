import goodMorning from "../assets/videos/Goodmorning.mp4";
import strongMan from "../assets/videos/strongman.mp4";
import goToWork from "../assets/videos/gotowork.mp4";
import helloComeHome from "../assets/videos/hellocometomyhome.mp4";
import woman from "../assets/videos/woman.mp4";
import sorry from "../assets/videos/sorry.mp4";
import dancePlease from "../assets/videos/danceplease.mp4";

// Base animated avatar video mappings
export const baseSignVideos = {
    "good morning": goodMorning,
    "strong man": strongMan,
    "go to work": goToWork,
    "hello come to my home": helloComeHome,
    "woman": woman,
    "sorry": sorry,
    "dance please": dancePlease
};

// Comprehensive Vocabulary & Natural Language Synonyms Dictionary
// Maps everyday expressions, Hindi phrases, and greetings to matching avatar animations
export const signVideos = {
    // 1. Greetings & Morning
    "good morning": goodMorning,
    "morning": goodMorning,
    "subah bakhair": goodMorning,
    "shubh prabhat": goodMorning,
    "good day": goodMorning,
    "wake up": goodMorning,

    // 2. Hello, Welcome & Home Invitations
    "hello come to my home": helloComeHome,
    "hello": helloComeHome,
    "hi": helloComeHome,
    "hey": helloComeHome,
    "welcome": helloComeHome,
    "come home": helloComeHome,
    "come to my home": helloComeHome,
    "visit my home": helloComeHome,
    "welcome home": helloComeHome,
    "namaste": helloComeHome,
    "namaskar": helloComeHome,
    "aao ghar": helloComeHome,
    "ghar aao": helloComeHome,

    // 3. Apology, Regret & Forgiveness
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

    // 4. Work, Job & Office
    "go to work": goToWork,
    "work": goToWork,
    "job": goToWork,
    "office": goToWork,
    "going to work": goToWork,
    "leave for work": goToWork,
    "kaam par jao": goToWork,
    "kaam": goToWork,
    "duty": goToWork,
    "business": goToWork,

    // 5. Strength, Power & Health
    "strong man": strongMan,
    "strong": strongMan,
    "strength": strongMan,
    "powerful": strongMan,
    "power": strongMan,
    "muscles": strongMan,
    "fitness": strongMan,
    "gym": strongMan,
    "tough": strongMan,
    "tagda": strongMan,
    "taqatwar": strongMan,
    "majboot": strongMan,

    // 6. Woman, Female, Lady, Mother
    "woman": woman,
    "women": woman,
    "lady": woman,
    "female": woman,
    "girl": woman,
    "aurat": woman,
    "mahila": woman,
    "ladki": woman,
    "sister": woman,

    // 7. Dance, Music, Joy & Celebration
    "dance please": dancePlease,
    "dance": dancePlease,
    "dancing": dancePlease,
    "please dance": dancePlease,
    "nacho": dancePlease,
    "naach": dancePlease,
    "party": dancePlease,
    "celebrate": dancePlease,
    "music dance": dancePlease,
    "happy dance": dancePlease,
    "joy": dancePlease
};

// Categorized vocabulary for the UI suggested filters
export const signCategories = [
    {
        category: "Greetings & Polite",
        items: ["hello", "good morning", "sorry", "welcome", "namaste"]
    },
    {
        category: "Daily Life & Work",
        items: ["go to work", "office", "duty", "come home", "kaam"]
    },
    {
        category: "Emotions & Actions",
        items: ["dance please", "strong man", "happy dance", "forgive me"]
    },
    {
        category: "People & Family",
        items: ["woman", "lady", "girl", "strong man"]
    }
];