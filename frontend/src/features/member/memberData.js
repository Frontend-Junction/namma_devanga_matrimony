import { INITIAL_VALUES } from "../biodata/biodataOptions.js";

// Fictional data for development. Never use real member details here.
function withDefaults(overrides) {
  return {
    ...Object.fromEntries(Object.entries(INITIAL_VALUES).map(
      ([key, value]) => [key, Array.isArray(value) ? [...value] : value]
    )),
    ...overrides,
  };
}

export function createDemoProfile() {
  return {
    id: "demo-member-1",
    approvalStatus: "Approved",
    photos: [],
    primaryPhotoId: null,
    values: withDefaults({
      profileFor: "Self",
      fullName: "Demo Member",
      dateOfBirth: "1997-04-09",
      timeOfBirth: "15:50",
      placeOfBirth: "Bengaluru",
      gender: "Male (Groom)",
      caste: "Devanga",
      maritalStatus: "Never married / Unmarried",
      height: "5 ft 8 in",
      weightUnit: "kg",
      physicalStatus: "No disability",
      motherTongue: "Kannada",
      languages: ["Kannada", "English", "Hindi"],
      gotra: "Kashyapa",
      nakshatra: "Bharani",
      rashi: "Mesha (Aries)",
      kujaDosham: "No",
      eatingHabits: "Vegetarian",
      smokingHabits: "Non-smoker",
      drinkingHabits: "Non-drinker",
      nativeState: "Karnataka",
      nativeDistrict: "Bengaluru Urban",
      currentCity: "Bengaluru",
      mobile: "",
      email: "demo@devanga.test",
      aboutMe: "I value kindness, family traditions and mutual respect. I enjoy reading, travelling and spending quality time with my family.",
      education: "Bachelor's degree",
      course: "B.E. / B.Tech - Computer Science",
      employmentStatus: "Employed",
      occupation: "Software Engineer",
      employer: "Example Technology",
      workLocation: "Bengaluru",
      annualIncome: "₹5–10 lakh",
      familyType: "Nuclear",
      familyLocation: "Bengaluru, Karnataka",
      brothersCount: "0",
      sistersCount: "0",
      marriedBrothersCount: "0",
      marriedSistersCount: "0",
      partnerAgeMin: "24",
      partnerAgeMax: "31",
      partnerExpectations: "Kind, respectful and interested in building a supportive partnership.",
      consent: false,
    }),
  };
}

function candidate(id, values) {
  return { id, approvalStatus: "Approved", photos: [], primaryPhotoId: null, values: withDefaults(values) };
}

// No personal contact information is included in candidate records.
export const DEMO_CANDIDATES = [
  candidate("demo-101", {
    fullName: "Ananya K. (Demo)", gender: "Female (Bride)", dateOfBirth: "2000-05-15",
    caste: "Devanga", maritalStatus: "Never married / Unmarried",
    height: "5 ft 3 in", motherTongue: "Kannada", physicalStatus: "No disability",
    currentCity: "Bengaluru", nativeState: "Karnataka", nativeDistrict: "Bengaluru Urban",
    education: "Bachelor's degree", course: "BCA", occupation: "Software Developer",
    employmentStatus: "Employed", employmentSector: "Private sector", citizenship: "India", annualIncome: "₹5–10 lakh",
    rashi: "Vrishabha (Taurus)", nakshatra: "Rohini", kujaDosham: "No",
    eatingHabits: "Vegetarian", smokingHabits: "Non-smoker", drinkingHabits: "Non-drinker",
  }),
  candidate("demo-102", {
    fullName: "Sneha M. (Demo)", gender: "Female (Bride)", dateOfBirth: "1998-11-20",
    caste: "Nekara", maritalStatus: "Never married / Unmarried",
    height: "5 ft 4 in", motherTongue: "Kannada", physicalStatus: "No disability",
    currentCity: "Mysuru", nativeState: "Karnataka", nativeDistrict: "Mysuru",
    education: "Master's degree", course: "MBA", occupation: "Business Analyst",
    employmentStatus: "Employed", employmentSector: "Private sector", citizenship: "India", annualIncome: "₹5–10 lakh",
    nakshatra: "Swati", kujaDosham: "Not known",
    eatingHabits: "Non-vegetarian", smokingHabits: "Non-smoker", drinkingHabits: "Non-drinker",
  }),
  candidate("demo-103", {
    fullName: "Kavya R. (Demo)", gender: "Female (Bride)", dateOfBirth: "1993-03-10",
    caste: "Devanga", maritalStatus: "Never married / Unmarried",
    height: "5 ft 5 in", motherTongue: "Telugu", physicalStatus: "No disability",
    currentCity: "Hyderabad", nativeState: "Telangana", nativeDistrict: "Hyderabad",
    education: "Master's degree", course: "M.Sc", occupation: "Research Associate",
    employmentStatus: "Employed", employmentSector: "Private sector", citizenship: "India", annualIncome: "₹10–20 lakh",
    nakshatra: "Anuradha", kujaDosham: "No",
    eatingHabits: "Vegetarian", smokingHabits: "Non-smoker", drinkingHabits: "Non-drinker",
  }),
  candidate("demo-104", {
    fullName: "Kiran S. (Demo)", gender: "Male (Groom)", dateOfBirth: "1998-09-22",
    caste: "Nekara", maritalStatus: "Never married / Unmarried",
    height: "5 ft 7 in", motherTongue: "Kannada", physicalStatus: "No disability",
    currentCity: "Hubballi", nativeState: "Karnataka", nativeDistrict: "Dharwad",
    education: "Bachelor's degree", course: "B.Com", occupation: "Accountant",
    employmentStatus: "Employed", employmentSector: "Private sector", citizenship: "India", annualIncome: "₹3–5 lakh",
    nakshatra: "Hasta", kujaDosham: "No",
    eatingHabits: "Vegetarian", smokingHabits: "Non-smoker", drinkingHabits: "Non-drinker",
  }),
];
