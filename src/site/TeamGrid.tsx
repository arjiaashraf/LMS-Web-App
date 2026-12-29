import { TEAM } from "./data";
import Photo from "./Photo";

export default function TeamGrid({ dark = false }: { dark?: boolean }) {
  return (
    <ul className="mt-10 flex flex-wrap justify-center gap-5 first:mt-0">
      {TEAM.map((person) => (
        <li key={person.photo} className="w-[calc(50%-0.625rem)] lg:w-[calc(33.333%-0.84rem)]">
          <Photo src={person.photo} alt={person.name || person.role} className="aspect-[4/5] w-full" />
          <p className={`mt-3 text-lg font-bold ${dark ? "text-white" : "text-[#002855]"}`}>{person.name || person.role}</p>
          {person.name && <p className={`text-sm font-semibold ${dark ? "text-orange-300" : "text-[#c2560c]"}`}>{person.role}</p>}
        </li>
      ))}
    </ul>
  );
}
