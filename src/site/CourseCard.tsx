import { Link } from "react-router-dom";
import { categoryName, courseImage, SHOW_FEES, type SiteCourse } from "./data";

export default function CourseCard({ course }: { course: SiteCourse }) {
  const image = courseImage(course);
  return (
    <Link to={`/our-courses/${course.id}`} className="s-lift group overflow-hidden rounded-3xl border bg-white">
      <div className="relative aspect-[16/10] overflow-hidden bg-[#002855]">
        {image ? <img src={image} alt="" loading="lazy" className="h-full w-full object-cover transition duration-500 group-hover:scale-110" />
          : <span className="flex h-full items-center justify-center px-4 text-center text-xl font-black text-white">{course.title}</span>}
        {SHOW_FEES && Number(course.fee) > 0 && <span className="absolute bottom-3 left-3 rounded-lg bg-[#f97316] px-3 py-1 text-sm font-bold text-[#1a0d02]">${Number(course.fee)}</span>}
      </div>
      <div className="p-4">
        <h3 className="font-bold text-[#002855] group-hover:text-[#f97316]">{course.title}</h3>
        <p className="mt-1 text-xs font-semibold text-slate-500">{categoryName(course)}</p>
      </div>
    </Link>
  );
}
