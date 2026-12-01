export type MapCamera={scale:number;x:number;y:number};
export type MapPoint={x:number;y:number};
export const MAP_WIDTH=1080,MAP_HEIGHT=435,MIN_ZOOM=1,MAX_ZOOM=8;
export const initialMapCamera:MapCamera={scale:1,x:0,y:0};
export function boundCamera(camera:MapCamera):MapCamera{const scale=Math.max(MIN_ZOOM,Math.min(MAX_ZOOM,camera.scale));return {scale,x:Math.min(0,Math.max(MAP_WIDTH*(1-scale),camera.x)),y:Math.min(0,Math.max(MAP_HEIGHT*(1-scale),camera.y))};}
export function zoomCamera(camera:MapCamera,scale:number,anchor:MapPoint):MapCamera{const next=Math.max(MIN_ZOOM,Math.min(MAX_ZOOM,scale)),ratio=next/camera.scale;return boundCamera({scale:next,x:anchor.x-(anchor.x-camera.x)*ratio,y:anchor.y-(anchor.y-camera.y)*ratio});}
export function gestureCamera(camera:MapCamera,from:MapPoint,to:MapPoint,ratio:number):MapCamera{const zoomed=zoomCamera(camera,camera.scale*ratio,from);return boundCamera({...zoomed,x:zoomed.x+to.x-from.x,y:zoomed.y+to.y-from.y});}
