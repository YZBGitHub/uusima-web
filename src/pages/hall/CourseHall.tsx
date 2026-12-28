import React, { useEffect, useMemo, useRef, useState } from 'react';
import { BookOpen, X } from 'lucide-react';
import AppHeader from '../../components/AppHeader';
import {
  courseLevels, courseMajors, courseSorts, courseTypes, defaultHallCourses,
  filterHallCourses, getPublishedHallCourses,
  type CourseCoverTheme, type CourseHallFilters, type HallCourse,
} from './courseHallCatalog';
import './halls.css';
import './course-hall.css';

const asset = (name: string) => `/course-hall/${name}`;
const PAGE_SIZE = 30;
const initialFilters: CourseHallFilters = {
  major: '', subcategory: '', type: '', level: '', tag: '', keyword: '', onlyPurchased: false, sort: '综合排序',
};
const coverAssets: Record<CourseCoverTheme, string> = {
  mobile: '20c08.png', agriculture: 'e5041.png', learning: '8a7e6.png', code: '47a85.png',
  chip: '306af.png', prism: '42ac3.png', aurora: '44997.png', rings: '5b372.png',
};

function CourseCover({ course }: { course: HallCourse }) {
  const environments = course.theme === 'agriculture' ? [] : course.theme === 'learning' ? ['jupyter'] : course.theme === 'code' ? ['nle'] : ['uusima', 'nle', 'jupyter', 'more'];
  return (
    <span className={`course-tile-cover course-cover-${course.theme}${course.cover ? ' course-cover-custom' : ''}`}>
      <img className="course-cover-art" src={course.cover || asset(coverAssets[course.theme])} alt="" loading="lazy" />
      <img className="course-cover-symbol" src={asset('098fa.png')} alt="" />
      {!course.isPurchased && <span className="course-cover-lock" title="未购买"><img src={asset('50afd.svg')} alt="未购买" /></span>}
      {course.isCustom && <span className="course-cover-custom-tag">自建</span>}
      <span className="course-cover-copy">
        <span className="course-cover-heading">{course.title}</span>
        <span className="course-cover-english">{course.theme === 'agriculture' ? 'Development Of AI Agricultural Intelligent Recognition Applications' : course.theme === 'learning' ? 'Machine Learning Basic Application' : 'Project Based Learning And Practical Application Development'}</span>
      </span>
      <span className="course-cover-bottom">
        <span className="course-environments" aria-label="实验环境">
          {environments.map(environment => environment === 'more' ? <img key={environment} className="course-environment-more" src={asset('4fdba.svg')} alt="更多实验环境" /> : (
            <span key={environment} className={`course-environment course-environment-${environment}`} title={environment === 'uusima' ? 'UUSIMA' : environment === 'nle' ? '新大陆实验平台' : 'Jupyter'}>
              <img src={asset(environment === 'uusima' ? '2b67f.png' : environment === 'nle' ? 'cd055.png' : 'd232f.png')} alt={environment === 'uusima' ? 'UUSIMA' : environment === 'nle' ? '新大陆' : 'Jupyter'} />
            </span>
          ))}
        </span>
        {course.theme !== 'agriculture' && course.theme !== 'learning' && <span className="course-ai-label"><span className="course-ai-symbol"><img src={asset('2c81a.svg')} alt="" /></span><span>AI<span className="course-ai-text">对话</span></span></span>}
      </span>
    </span>
  );
}

function FilterSelect({ label, value, options, onChange }: { label: string; value: string; options: string[]; onChange: (value: string) => void }) {
  return (
    <span className={`course-filter-select${value ? ' has-value' : ''}`}>
      <select aria-label={label} value={value} onChange={event => onChange(event.target.value)}>
        <option value="">{label}</option>
        {options.map(option => <option key={option} value={option}>{option}</option>)}
      </select>
      <img src={asset('039d9.svg')} alt="" />
    </span>
  );
}

function HallFooter() {
  return (
    <footer className="course-hall-footer">
      <div className="course-footer-contact">
        <div><p>商务合作</p><a href="mailto:business@uusima.com">business@uusima.com</a></div>
        <div><p>公司地址</p><address>北京市海淀区首体南路22号国兴大厦15层</address></div>
        <a className="course-footer-contact-button" href="mailto:business@uusima.com"><img src={asset('3b52a.svg')} alt="" />联系我们</a>
      </div>
      <div className="course-footer-divider"><img src={asset('a689a.svg')} alt="" /></div>
      <div className="course-footer-bottom">
        <img className="course-footer-logo" src={asset('ea247.png')} alt="UUSIMA 智慧教学实验平台" />
        <p>北京新大陆时代科技有限公司　京ICP备2023020373号-1　京B2-20241987　京公网安备11010802045808　京网文【2024】4578-215号</p>
        <span>探索新大陆 · 开启全球未来</span>
      </div>
    </footer>
  );
}

export default function CourseHall({ onNavigate }: { onNavigate?: (view: string, extra?: any) => void }) {
  const [filters, setFilters] = useState(initialFilters);
  const [publishedCustomCourses, setPublishedCustomCourses] = useState<HallCourse[]>([]);
  const [page, setPage] = useState(1);
  const [isStuck, setIsStuck] = useState(false);
  const pageRef = useRef<HTMLDivElement>(null);
  const filterSentinel = useRef<HTMLDivElement>(null);
  const resultsRef = useRef<HTMLElement>(null);

  useEffect(() => {
    const loadPublishedCourses = () => {
      try {
        setPublishedCustomCourses(getPublishedHallCourses(localStorage.getItem('uusima_custom_courses')));
      } catch (error) {
        console.error('读取已发布课程失败', error);
        setPublishedCustomCourses([]);
      }
    };
    loadPublishedCourses();
    window.addEventListener('storage', loadPublishedCourses);
    return () => window.removeEventListener('storage', loadPublishedCourses);
  }, []);

  useEffect(() => {
    const header = pageRef.current?.querySelector('header');
    if (!header) return;
    let headerHeight = 0;
    const updateStickyState = () => {
      const sentinelTop = filterSentinel.current?.getBoundingClientRect().top;
      setIsStuck(sentinelTop !== undefined && sentinelTop <= headerHeight);
    };
    const updateHeaderHeight = () => {
      headerHeight = header.getBoundingClientRect().height;
      pageRef.current?.style.setProperty('--course-nav-height', `${headerHeight}px`);
      updateStickyState();
    };
    const resizeObserver = new ResizeObserver(updateHeaderHeight);
    resizeObserver.observe(header);
    window.addEventListener('scroll', updateStickyState, { passive: true });
    updateHeaderHeight();
    return () => { resizeObserver.disconnect(); window.removeEventListener('scroll', updateStickyState); };
  }, []);

  const courses = useMemo(() => [...publishedCustomCourses, ...defaultHallCourses], [publishedCustomCourses]);
  const filteredCourses = useMemo(() => filterHallCourses(courses, filters), [courses, filters]);
  const subcategories = useMemo(() => [...new Set(courses.filter(course => !filters.major || course.major === filters.major).map(course => course.subcategory).filter(Boolean))], [courses, filters.major]);
  const pageCount = Math.max(1, Math.ceil(filteredCourses.length / PAGE_SIZE));
  const currentPage = Math.min(page, pageCount);
  const visibleCourses = filteredCourses.slice((currentPage - 1) * PAGE_SIZE, currentPage * PAGE_SIZE);
  const pageNumbers = Array.from({ length: pageCount }, (_, index) => index + 1).filter(number => pageCount <= 7 || number === 1 || number === pageCount || Math.abs(number - currentPage) <= 1);

  const updateFilter = <K extends keyof CourseHallFilters>(key: K, value: CourseHallFilters[K]) => {
    setFilters(previous => ({ ...previous, [key]: value, ...(key === 'major' ? { subcategory: '' } : {}) }));
    setPage(1);
  };
  const resetFilters = () => { setFilters(initialFilters); setPage(1); };
  const changePage = (nextPage: number) => {
    setPage(nextPage);
    const results = resultsRef.current;
    if (results) window.scrollTo({ top: window.scrollY + results.getBoundingClientRect().top - (parseFloat(pageRef.current?.style.getPropertyValue('--course-nav-height') || '64') + 80), behavior: 'instant' });
  };

  return (
    <div ref={pageRef} className="hall-page hall-course-page course-hall">
      <div className="course-hero-background" aria-hidden="true">
        <div className="course-hero-canvas">
          <div className="course-hero-base"><img src={asset('0da6a.png')} alt="" /></div>
          <img className="course-hero-color course-hero-color-one" src={asset('02847.svg')} alt="" />
          <img className="course-hero-color course-hero-color-two" src={asset('3e4ab.svg')} alt="" />
          <img className="course-hero-color course-hero-color-three" src={asset('da3e3.svg')} alt="" />
          <img className="course-hero-color course-hero-color-four" src={asset('98383.svg')} alt="" />
          <img className="course-hero-light" src={asset('83431.svg')} alt="" />
          <img className="course-hero-spark" src={asset('9799e.svg')} alt="" />
          <img className="course-hero-fade" src={asset('6c55d.png')} alt="" />
        </div>
      </div>
      <AppHeader className="hall-header" appearance="course-hall" activeTab="course-hall" onNavigate={onNavigate} onSwitchTenant={() => onNavigate?.('personal')} />
      <section className="course-hero" aria-labelledby="course-hall-title">
        <h1 id="course-hall-title">在课程里<span className="course-title-orange">实</span><span className="course-title-blue">践</span>，在项目中<span className="course-title-yellow">成</span><span className="course-title-green">长</span></h1>
        <p>AI、大数据、化工、农业数字化实战课程，一站式产教学习阵地</p>
        <form className="course-hall-search" role="search" onSubmit={event => { event.preventDefault(); resultsRef.current?.scrollIntoView({ block: 'start', behavior: 'smooth' }); }}>
          <span className="course-search-tag">
            <select aria-label="课程标签" value={filters.tag} onChange={event => updateFilter('tag', event.target.value)}>
              <option value="">标签名</option><option>AI学伴</option><option>仿真</option><option>自建课程</option>
            </select>
            <img src={asset('edb62.svg')} alt="" />
          </span>
          <button type="submit" className="course-search-submit" aria-label="搜索课程"><img src={asset('dc587.svg')} alt="" /></button>
          <input type="search" aria-label="搜索课程名称" placeholder="请输入你感兴趣的课程名称" value={filters.keyword} onChange={event => updateFilter('keyword', event.target.value)} />
          {filters.keyword && <button type="button" className="course-search-clear" onClick={() => updateFilter('keyword', '')} aria-label="清空搜索"><X size={16} /></button>}
        </form>
      </section>
      <div className="course-filter-sentinel" ref={filterSentinel} />
      <div className={`course-hall-filter-bar${isStuck ? ' is-stuck' : ''}`}>
        <div className="course-hall-filter-inner">
          <nav className="course-major-tabs" aria-label="课程专业">
            {courseMajors.map((major, index) => <button type="button" key={major} aria-pressed={filters.major === (index === 0 ? '' : major)} onClick={() => updateFilter('major', index === 0 ? '' : major)}>{major}</button>)}
          </nav>
          <div className="course-secondary-filters">
            <FilterSelect label="子类" value={filters.subcategory} options={subcategories} onChange={value => updateFilter('subcategory', value)} />
            <FilterSelect label="类型" value={filters.type} options={courseTypes} onChange={value => updateFilter('type', value)} />
            <FilterSelect label="层次" value={filters.level} options={courseLevels} onChange={value => updateFilter('level', value)} />
            <span className="course-filter-select course-sort-select"><select aria-label="课程排序" value={filters.sort} onChange={event => updateFilter('sort', event.target.value)}>{courseSorts.map(sort => <option key={sort}>{sort}</option>)}</select><img src={asset('039d9.svg')} alt="" /></span>
            <label className="course-purchased-filter"><input type="checkbox" checked={filters.onlyPurchased} onChange={event => updateFilter('onlyPurchased', event.target.checked)} /><span className="course-checkbox" aria-hidden="true">{filters.onlyPurchased && <img src={asset('956af.svg')} alt="" />}</span>显示我的课程</label>
          </div>
        </div>
      </div>
      <main ref={resultsRef} className="course-hall-results" aria-label="课程列表">
        <p className="sr-only" aria-live="polite">共 {filteredCourses.length} 门课程，第 {currentPage} 页，共 {pageCount} 页</p>
        {visibleCourses.length ? <div className="course-tile-grid">
          {visibleCourses.map(course => <button type="button" key={`${course.isCustom ? 'custom' : 'platform'}-${course.id}`} className="course-tile" onClick={() => onNavigate?.('course-detail', course)} aria-label={`查看课程：${course.title}`}>
            <CourseCover course={course} />
            <span className="course-tile-title" title={course.title}>{course.title}</span>
          </button>)}
        </div> : <div className="course-hall-empty"><BookOpen size={36} /><h2>暂无匹配的课程</h2><p>试试其他关键词，或调整筛选条件</p><button type="button" onClick={resetFilters}>重置筛选</button></div>}
        {visibleCourses.length > 0 && <nav className="course-hall-pagination" aria-label="课程分页">
          <button type="button" aria-label="上一页" disabled={currentPage === 1} onClick={() => changePage(currentPage - 1)}><img src={asset('495b3.svg')} alt="" /></button>
          {pageNumbers.map((number, index) => <React.Fragment key={number}>{index > 0 && number - pageNumbers[index - 1] > 1 && <span className="course-page-ellipsis"><img src={asset('74577.svg')} alt="更多页码" /></span>}<button type="button" className="course-page-number" aria-label={`第 ${number} 页`} aria-current={number === currentPage ? 'page' : undefined} onClick={() => changePage(number)}>{number}</button></React.Fragment>)}
          <button type="button" aria-label="下一页" disabled={currentPage === pageCount} onClick={() => changePage(currentPage + 1)}><img src={asset('d2af7.svg')} alt="" /></button>
        </nav>}
      </main>
      <HallFooter />
    </div>
  );
}
