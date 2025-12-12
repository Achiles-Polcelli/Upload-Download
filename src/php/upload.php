<?php
$targetDir = __DIR__ . '/uploads_php';
if(!is_dir($targetDir)) mkdir($targetDir, 0777, true);

if($_SERVER['REQUEST_METHOD'] === 'POST'){
    if(!isset($_FILES['file'])){
        http_response_code(400);
        echo json_encode(['error'=>'arquivo não recebido']);
        exit;
    }
    $f = $_FILES['file'];
    if($f['error'] !== UPLOAD_ERR_OK){
        http_response_code(500);
        echo json_encode(['error'=>'upload error: '.$f['error']]);
        exit;
    }
    $name = time() . '-' . preg_replace('/[^a-zA-Z0-9\.\-_]/','_', basename($f['name']));
    $dest = $targetDir . '/' . $name;
    if(move_uploaded_file($f['tmp_name'], $dest)){
        $url = (isset($_SERVER['HTTPS'])? 'https':'http') . '://' . $_SERVER['HTTP_HOST'] . dirname($_SERVER['REQUEST_URI']) . '/uploads_php/' . rawurlencode($name);
        echo json_encode(['ok'=>true,'url'=>$url]);
    } else {
        http_response_code(500);
        echo json_encode(['error'=>'falha ao mover arquivo']);
    }
    exit;
}

$files = [];
foreach(glob($targetDir.'/*') as $f) $files[] = basename($f);
echo "<h1>Arquivos (PHP)</h1><ul>";
foreach($files as $fn) echo '<li><a href="uploads_php/'.rawurlencode($fn).'">'.htmlspecialchars($fn).'</a></li>';
echo '</ul>';
?>