import { Fragment } from 'react';

const RUBY_RE = /([\u3400-\u9fff々〆ヵヶ]+)《([^》]+)》/g;

interface RubyTextProps {
  text: string;
  /** false 时只显示汉字，不显示振假名 */
  ruby?: boolean;
  className?: string;
}

/**
 * 把 `漢字《かんじ》` 渲染成 <ruby>；关闭振假名时只保留汉字。
 * 其它文字原样输出（保留换行）。
 */
export function RubyText({ text, ruby = true, className }: RubyTextProps) {
  if (!ruby) {
    return <span className={className}>{text.replace(/《([^》]+)》/g, '')}</span>;
  }

  const nodes: React.ReactNode[] = [];
  let last = 0;
  let key = 0;
  for (const match of text.matchAll(RUBY_RE)) {
    const index = match.index ?? 0;
    if (index > last) nodes.push(<Fragment key={key++}>{text.slice(last, index)}</Fragment>);
    nodes.push(
      <ruby key={key++}>
        {match[1]}
        <rt>{match[2]}</rt>
      </ruby>,
    );
    last = index + match[0].length;
  }
  if (last < text.length) nodes.push(<Fragment key={key++}>{text.slice(last)}</Fragment>);
  return <span className={className}>{nodes}</span>;
}
