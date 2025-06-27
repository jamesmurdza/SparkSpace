import { useRouter } from "next/navigation";

export const useNavigation = () => {
  const router = useRouter();

  return {
    navigateToLogin: () => router.push("/login"),
    navigateToSignup: () => router.push("/signup"),
    navigateToMindmaps: () => router.push("/mindmaps"),
    navigateToChat: () => router.push("/chat"),
    navigateToAIMentor: () => router.push("/ai-mentor"),
    navigateToGetStarted: () => router.push("/get-started"),
    navigateToFeatures: () => {
      const section = document.getElementById("features");
      section?.scrollIntoView({ behavior: "smooth" });
    },
  };
};
