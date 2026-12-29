// Mobile-only projection of the verified, already-filtered response.
export function requestPageSize(height){return Math.max(1,Math.floor(((Number.isFinite(height)?height:0)+7)/149));}
export function requestPage(rows,page,size){
 const count=Math.max(1,Math.ceil(rows.length/size));
 const currentPage=Math.max(0,Math.min(page,count-1));
 const first=currentPage*size;
 return {pageCount:count,currentPage,first,rows:rows.slice(first,first+size)};
}
