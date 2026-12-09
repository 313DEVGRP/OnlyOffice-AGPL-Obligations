import { BASE_PATH } from "./utils";

// 로컬 public/sdkjs-plugins. 편집기 iframe 안에서 풀리는 기준이 달라지지 않도록
// 현재 origin 을 붙인 절대 URL 로 준다 (요청 시점에 계산).
export function getPluginsBase() {
  return globalThis.location.origin + BASE_PATH + "/sdkjs-plugins";
}

// public/sdkjs-plugins 에 있는 플러그인만 둔다. 다른 플러그인을 쓰려면 그 폴더에 받아 두고 여기에 추가한다
export const allPlugins = ["drawio"];

export const featuredPlugins = ["drawio"];

export function getPluginConfigUrl(name: string) {
  return `${getPluginsBase()}/${name}/config.json`;
}

export function getPluginsData(list: string[]) {
  return {
    url: "",
    pluginsData: list.map(getPluginConfigUrl),
    autostart: [],
  };
}
