# closet — Your Own Wardrobe

完整衣架交互、七件服装详情、模特展示及页脚，来自当前 c服 设计。

## 本地修改

需要 Node.js 22。

    npm ci
    npm run dev

## 发布到 GitHub Pages

将本目录源码（包含 .github）推送到 main 分支。在仓库 Settings → Pages → Source 选择 GitHub Actions，工作流成功后即可取得公开网址。后续提交到 main 会自动部署更新。

页面布局：index.html
衣架与详情交互：player-hd.js
入口：src/main.js
图片素材：public/assets/

npm run build 生成可部署的 dist 目录。已采用相对资源路径，兼容 GitHub 项目网址的仓库子路径。

## 鍦ㄧ嚎缃戝潃

https://gugecdx2-stack.github.io/closet-website/

宸插惎鐢?GitHub Pages锛圫ource: GitHub Actions锛夈€傛帹閫佸埌 main 浼氳嚜鍔ㄦ瀯寤?dist 骞跺彂甯冿紝绾?1-2 鍒嗛挓鍚庣敓鏁堛€俙r

瀛椾綋璧?static.figma.com锛涜嫢鍦ㄦ煇浜涚綉缁滀笅鏃犳硶鍔犺浇锛屼細鍥為€€鍒扮郴缁熷瓧浣撱€俙r
