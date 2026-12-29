import Head from "next/head";

const root = "https://dentle.sebrium.com";
export default function SearchHead({title, description, path}: {title:string; description:string; path:string}) {
  const url=root+path;
  const website={"@type":"WebSite","@id":root+"/#site",name:"Dentle",url:root+"/",inLanguage:"en"};
  const entity=path==="/" ? {
    "@type":"VideoGame",name:"Dentle",url,description,genre:["Puzzle","Educational"],
    isAccessibleForFree:true,gamePlatform:"Web browser",inLanguage:"en",
    publisher:{"@type":"Organization",name:"Sebrium Industries",url:"https://sebrium.com/"},
    image:root+"/api/social"
  } : {
    "@type":"WebPage",name:title,description,url,inLanguage:"en",isPartOf:{"@id":website["@id"]}
  };
  return <Head>
    <title>{title}</title>
    <meta name="description" content={description}/>
    <link rel="canonical" href={url}/>
    <link rel="icon" type="image/svg+xml" href="/dentle.svg"/>
    <meta name="robots" content="index,follow,max-image-preview:large"/>
    <meta property="og:type" content="website"/>
    <meta property="og:site_name" content="Dentle"/>
    <meta property="og:title" content={title}/>
    <meta property="og:description" content={description}/>
    <meta property="og:url" content={url}/>
    <meta property="og:image" content={root+"/api/social"}/>
    <meta property="og:image:width" content="1200"/>
    <meta property="og:image:height" content="630"/>
    <meta property="og:image:alt" content="Dentle. Daily dental diagnosis game. One case, six tries."/>
    <meta name="twitter:card" content="summary_large_image"/>
    <meta name="twitter:title" content={title}/>
    <meta name="twitter:description" content={description}/>
    <meta name="twitter:image" content={root+"/api/social"}/>
    <script type="application/ld+json" dangerouslySetInnerHTML={{__html:JSON.stringify({"@context":"https://schema.org","@graph":[website,entity]}).replace(/</g,"\\u003c")}}/>
  </Head>;
}
