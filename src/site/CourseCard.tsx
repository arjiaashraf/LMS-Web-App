import { Link } from "react-router-dom";
import { ArrowUpRight } from "lucide-react";
import { categoryName, courseImage, SHOW_FEES, type SiteCourse } from "./data";

export default function CourseCard({ course }: { course: SiteCourse }) {
  const image = courseImage(course);
  return (
    <Link to={`/our-courses/${course.id}`} className="s-zoomer group flex flex-col rounded-md border border-slate-200 bg-white transition-shadow hover:shadow-xl">
      <div className="aspect-[16/10] overflow-hidden bg-[#002855]">
        {image ? <img src={image} alt="" loading="lazy" className="h-full w-full object-cover" />
          : <span className="flex h-full items-center justify-center px-4 text-center text-xl font-bold text-white">{course.title}</span>}
      </div>
      <div className="flex grow flex-col p-5">
        <p className="text-sm font-semibold text-[#c2560c]">{categoryName(course)}</p>
        <h3 className="mt-1 text-xl font-semibold text-[#002855]">{course.title}</h3>
        <p className="mt-auto flex items-center justify-between pt-4 font-bold text-[#002855]">
          <span>{SHOW_FEES && Number(course.fee) > 0 ? `$${Number(course.fee)}` : "View course"}</span>
          <ArrowUpRight className="text-[#f97316] transition group-hover:translate-x-1" />
        </p>
      </div>
    </Link>
  );
}
