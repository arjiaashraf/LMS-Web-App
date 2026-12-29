import { TEAM } from "./data";
import Photo from "./Photo";

export default function TeamGrid({ dark = false }: { dark?: boolean }) {
  return (
    <ul className="mt-10 flex flex-wrap justify-center gap-5 first:mt-0">
      {TEAM.map((person) => (
        <li key={person.name} className="w-[calc(50%-0.625rem)] max-w-[11.5rem] text-center sm:w-44">
          {person.photo ? <Photo src={person.photo} alt={person.name || person.role} className="aspect-[4/5] w-full" />
            : <div className="s-initials aspect-[4/5] w-full" aria-hidden="true">{person.name.split(" ").map((w) => w[0]).join("")}</div>}
          <p className={`mt-3 font-bold leading-snug ${dark ? "text-white" : "text-[#002855]"}`}>{person.name || person.role}</p>
          {person.name && <p className={`text-sm font-semibold ${dark ? "text-orange-300" : "text-[#c2560c]"}`}>{person.role}</p>}
        </li>
      ))}
    </ul>
  );
}
