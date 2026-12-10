import { redirect } from "next/navigation";

// The inbox is the product's front door, so "/" just goes there.
export default function Home() {
  redirect("/inbox");
}
