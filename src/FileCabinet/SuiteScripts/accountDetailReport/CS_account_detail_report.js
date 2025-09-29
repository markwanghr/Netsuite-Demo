/**
 * @NApiVersion 2.1
 * @NScriptType ClientScript
 * @NModuleScope SameAccount
 */
define(['N/currentRecord', 'N/record', 'N/runtime', 'N/search', 'N/url','N/https'],
    function(crd, record, runtime, search, urls,https) {

        /**
         * Function to be executed after page is initialized.
         *
         * @param {Object} scriptContext
         * @param {Record} scriptContext.currentRecord - Current form record
         * @param {string} scriptContext.mode - The mode in which the record is being accessed (create, copy, or edit)
         *
         * @since 2015.2
         */
        const $ = jQuery;
        function pageInit(scriptContext) {
            window.createHitCustomDialog = createHitCustomDialog;
            window.hideHitCustomDialog = hideHitCustomDialog;
        }

        /**
         * Function to be executed when field is changed.
         *
         * @param {Object} scriptContext
         * @param {Record} scriptContext.currentRecord - Current form record
         * @param {string} scriptContext.sublistId - Sublist name
         * @param {string} scriptContext.fieldId - Field name
         * @param {number} scriptContext.lineNum - Line number. Will be undefined if not a sublist or matrix field
         * @param {number} scriptContext.columnNum - Line number. Will be undefined if not a matrix field
         *
         * @since 2015.2
         */
        function fieldChanged(scriptContext) {
            const fieldId = scriptContext.fieldId;
            const rec = scriptContext.currentRecord;
        }

        function changeURLArg(url,arg,arg_val){
            const pattern = arg + '=([^&]*)';
            const replaceText = arg + '=' + arg_val;
            if(url.match(pattern)){
                let tmp = '/('+ arg + '=)([^&]*)/gi';
                tmp = url.replace(eval(tmp),replaceText);
                return tmp;
            }else{
                if(url.match('[\?]')){
                    return url + '&' + replaceText;
                }else{
                    return url + '?' + replaceText;
                }
            }
        }

        /**
         * Function to be executed when field is slaved.
         *
         * @param {Object} scriptContext
         * @param {Record} scriptContext.currentRecord - Current form record
         * @param {string} scriptContext.sublistId - Sublist name
         * @param {string} scriptContext.fieldId - Field name
         *
         * @since 2015.2
         */
        function postSourcing(scriptContext) {

        }

        /**
         * Function to be executed after sublist is inserted, removed, or edited.
         *
         * @param {Object} scriptContext
         * @param {Record} scriptContext.currentRecord - Current form record
         * @param {string} scriptContext.sublistId - Sublist name
         *
         * @since 2015.2
         */
        function sublistChanged(scriptContext) {

        }

        /**
         * Function to be executed after line is selected.
         *
         * @param {Object} scriptContext
         * @param {Record} scriptContext.currentRecord - Current form record
         * @param {string} scriptContext.sublistId - Sublist name
         *
         * @since 2015.2
         */
        function lineInit(scriptContext) {

        }

        /**
         * Validation function to be executed when field is changed.
         *
         * @param {Object} scriptContext
         * @param {Record} scriptContext.currentRecord - Current form record
         * @param {string} scriptContext.sublistId - Sublist name
         * @param {string} scriptContext.fieldId - Field name
         * @param {number} scriptContext.lineNum - Line number. Will be undefined if not a sublist or matrix field
         * @param {number} scriptContext.columnNum - Line number. Will be undefined if not a matrix field
         *
         * @returns {boolean} Return true if field is valid
         *
         * @since 2015.2
         */
        function validateField(scriptContext) {

        }

        /**
         * Validation function to be executed when sublist line is committed.
         *
         * @param {Object} scriptContext
         * @param {Record} scriptContext.currentRecord - Current form record
         * @param {string} scriptContext.sublistId - Sublist name
         *
         * @returns {boolean} Return true if sublist line is valid
         *
         * @since 2015.2
         */
        function validateLine(scriptContext) {

        }

        /**
         * Validation function to be executed when sublist line is inserted.
         *
         * @param {Object} scriptContext
         * @param {Record} scriptContext.currentRecord - Current form record
         * @param {string} scriptContext.sublistId - Sublist name
         *
         * @returns {boolean} Return true if sublist line is valid
         *
         * @since 2015.2
         */
        function validateInsert(scriptContext) {

        }

        /**
         * Validation function to be executed when record is deleted.
         *
         * @param {Object} scriptContext
         * @param {Record} scriptContext.currentRecord - Current form record
         * @param {string} scriptContext.sublistId - Sublist name
         *
         * @returns {boolean} Return true if sublist line is valid
         *
         * @since 2015.2
         */
        function validateDelete(scriptContext) {

        }

        /**
         * Validation function to be executed when record is saved.
         *
         * @param {Object} scriptContext
         * @param {Record} scriptContext.currentRecord - Current form record
         * @returns {boolean} Return true if record is valid
         *
         * @since 2015.2
         */
        function saveRecord(scriptContext) {

        }

        //下一页
        function nextPage(page){
            let pageUrl = window.location.href;
            pageUrl = changeURLArg(pageUrl,'curPage',page);
            setWindowChanged(window, false);
            window.location.href = pageUrl;
        }

        //搜索
        function searchInfo(){
            const url = window.location.href;
            let url_search = [];
            url_search = url.split('&');
            let getURL = '';
            const thisRecord = crd.get();
            //获取客户输入的筛选值
            const subsidiary = thisRecord.getValue({fieldId: 'custpage_subsidiary'});
            const startDate = thisRecord.getText({fieldId: 'custpage_start_date'});
            const endDate = thisRecord.getText({fieldId: 'custpage_end_date'});
            const entityId = thisRecord.getValue({fieldId: 'custpage_entity'});
            const entity = thisRecord.getText({fieldId: 'custpage_entity'});
            const account = thisRecord.getValue({fieldId: 'custpage_account'}).toString();
            const mandatoryFields = [];
            if (!subsidiary) mandatoryFields.push('Subsidiary');
            if (!startDate) mandatoryFields.push('Date From');
            if (!endDate) mandatoryFields.push('Date To');
            if (!account) mandatoryFields.push('Account');
            if (mandatoryFields.length > 0) {
                createHitCustomDialog(`Please enter value(s) for: ${mandatoryFields.join(', ')}`);
                return false;
            }

            getURL += "&isSearch="  + encodeURIComponent('T');
            if(subsidiary) {
                getURL += "&subsidiary="  + encodeURIComponent(subsidiary);
            }
            if(startDate) {
                getURL += "&startDate="  + encodeURIComponent(startDate);
            }
            if(endDate) {
                getURL += "&endDate="  + encodeURIComponent(endDate);
            }
            if(entity) {
                getURL += "&entity="  + encodeURIComponent(entity);
                getURL += "&entityId="  + encodeURIComponent(entityId);
            }
            if(account) {
                getURL += "&account="  + encodeURIComponent(account);
            }
            getURL += "&curPage="  + encodeURIComponent('1');
            const pageCnt = thisRecord.getValue('custpage_body_page_count') || runtime.getCurrentUser().getPreference('LISTSEGMENTSIZE');
            getURL += "&size="  + encodeURIComponent(pageCnt);
            setWindowChanged(window, false);
            window.location.href = url_search[0] + "&" + url_search[1] + getURL;
        }


        function setArgs(argsName,args,url) {
            if (args) {
                url = changeURLArg(url,argsName,args);
            }else {
                url = changeURLArg(url,argsName,'');
            }
            return url;
        }


        //下载excel文件
        function downLoad(type) {
            addPageLoading();

            const rec = crd.get();

            //获取客户输入的筛选值
            const subsidiary = rec.getValue({fieldId: 'custpage_subsidiary'});
            const startDate = rec.getText({fieldId: 'custpage_start_date'});
            const endDate = rec.getText({fieldId: 'custpage_end_date'});
            const entity = rec.getText({fieldId: 'custpage_entity'});
            const account = rec.getValue({fieldId: 'custpage_account'}).toString();

            const mandatoryFields = [];
            if (!subsidiary) mandatoryFields.push('Subsidiary');
            if (!startDate) mandatoryFields.push('Date From');
            if (!endDate) mandatoryFields.push('Date To');
            if (!account) mandatoryFields.push('Account');
            if (mandatoryFields.length > 0) {
                createHitCustomDialog(`Please enter value(s) for: ${mandatoryFields.join(', ')}`);
                return false;
            }
            const dpId = 'customdeploy_sl_account_detail_rep';
            let download_url = urls.resolveScript({
                scriptId: 'customscript_sl_account_detail_rep',
                deploymentId: dpId
            });
            const isDownload = 'T';
            download_url = setArgs('isSearch','T',download_url);
            download_url = setArgs('download',isDownload,download_url);
            download_url = setArgs('subsidiary',subsidiary,download_url);
            download_url = setArgs('startDate',startDate,download_url);
            download_url = setArgs('endDate',endDate,download_url);
            download_url = setArgs('entity',entity,download_url);
            download_url = setArgs('account',account,download_url);
            download_url = setArgs('asyncDownload','T',download_url);
            try {
                // window.open(download_url);
                setTimeout(function () {
                    const responseData = https.get({
                        url: download_url,
                    });
                    console.log('responseData.code',responseData.code);
                    if (responseData.code === 200) {
                        console.log('responseData.body',responseData.body);
                        if (responseData.body.indexOf('ERROR:') > -1) {
                            createHitCustomDialog(responseData.body);
                            return false;
                        }
                        else {
                            downloadFileClient(responseData.body);
                        }
                    }
                }, 200)

            } catch (e) {
                console.error('错误消息：',e);
                createHitCustomDialog('There is an error. Please contact your administrator');
            }

            setTimeout(function () {
                hideLoading();
            }, 3000)

        }

        //浏览器客户端转excel文件
        function downloadFileClient(body) {
            const rec = crd.get();
            const sName = rec.getText({fieldId: 'custpage_subsidiary'}).split(':')[rec.getText({fieldId: 'custpage_subsidiary'}).split(':').length - 1].trim();
            const fileName = `【${sName}】Account Detail Report.xls`;
            if (!fileName) return;
            const blob = new Blob([body],{ type: 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet' })
            console.log('fileName',fileName)
            if ('download' in document.createElement('a')) {
                // 非IE下载
                const elink = document.createElement('a')
                elink.download = fileName
                elink.style.display = 'none'
                elink.href = URL.createObjectURL(blob)
                document.body.appendChild(elink)
                elink.click()
                URL.revokeObjectURL(elink.href) // 释放URL 对象
                document.body.removeChild(elink)

                //window.close();
            } else {
                // IE10+下载
                navigator.msSaveBlob(blob, fileName)

                //window.close();
            }

        }


        //创建自定义的提示对话框
        function createHitCustomDialog(msg) {
            if (!window.descritionDialog) {
                addPageLoading()
                window.descritionDialog = true;
                const cDialog = document.createElement('div');
                cDialog.innerHTML = `
            <div id="ns_custom_waring_dialog"  style="z-index: 999999; position: fixed; top: 50%; left: 50%; transform: translate(-50%, -50%); background: #f8f9fa; border: 2px solid #343a40; padding: 20px; border-radius: 10px; box-shadow: 0 0 10px rgba(0, 0, 0, 0.5); text-align: center;">
                <p style="color: #343a40; font-size: 0.9em; font-weight: bold;">⚠️ ${msg}</br>&nbsp</br>&nbsp</p>
                <button id="cancel-confirm" onclick="hideHitCustomDialog();return false;" style="background-color: #0085CA; color: #fff; border: none; padding: 10px; margin: 10px; cursor: pointer; border-radius: 5px; width: 100px;">Ok</button>
            </div>
            `;
                document.body.appendChild(cDialog);
            }
        }

        //取消提示框
        function hideHitCustomDialog() {
            window.descritionDialog = false;
            jQuery('#ns_custom_waring_dialog').parent().remove();
            hideLoading('now')
        }

        //新增界面loading
        let loadingInitialized = false;
        let styleAdded = false;
        function addPageLoading() {
            if (!loadingInitialized || $('#iframe-loading').length === 0) {
                $('#iframe-loading').remove();

                //添加等待提示的遮罩层
                $('body').append(`
                    <div id="iframe-loading" style="
                        position: fixed;
                        top: 0;
                        left: 0;
                        width: 100%;
                        height: 100%;
                        background: rgba(0, 0, 0, 0.5);
                        z-index: 9999;
                        display: flex;
                        justify-content: center;
                        align-items: center;
                        backdrop-filter: blur(4px);">
                        <div style="
                            position: relative;
                            display: flex;
                            justify-content: center;
                            align-items: center;">
                            <div style="
                                width: 130px;   /* 修改了宽度 */
                                height: 130px;  /* 修改了高度 */
                                border: 12px solid #ddd; /* 可以适当加粗边框 */
                                border-top: 12px solid #007bff; /* 可以适当加粗边框 */
                                border-radius: 50%;
                                animation: spin 1s linear infinite;">
                            </div>
                            <div style="
                                position: absolute;
                                font-size: 0.8em;
                                color: #ffffff; /* 字体颜色改为白色，确保在深色背景上清晰可见 */
                                font-weight: bold;
                                text-align: center;">
                                Downloading...
                            </div>
                        </div>
                    </div>
                `);

                //动态添加旋转动画的样式到页面头部
                if (!styleAdded) {
                    styleAdded = true;
                    if ($('#spin-style').length === 0) {
                        $('head').append(`
                            <style id="spin-style">
                                @keyframes spin {
                                    from { transform: rotate(0deg); }
                                    to { transform: rotate(360deg); }
                                }
                            </style>
                        `);
                    }
                }
            }
            $('#iframe-loading').fadeIn(); // 使用渐入动画显示
        }



        // 隐藏等待提示的函数
        function hideLoading(type) {
            // 直接删除，不等待
            if (type === 'now') {
                $('#iframe-loading').remove();
                loadingInitialized = false;
            }
            else $('#iframe-loading').fadeOut(); // 使用渐出动画隐藏
        }




        return {
            pageInit: pageInit,
            nextPage: nextPage,
            // fieldChanged: fieldChanged,
            downLoad: downLoad,
            searchInfo: searchInfo,
            // postSourcing: postSourcing,
            // sublistChanged: sublistChanged,
            // lineInit: lineInit,
            // validateField: validateField,
            // validateLine: validateLine,
            // validateInsert: validateInsert,
            // validateDelete: validateDelete,
            // saveRecord: saveRecord
        };

    });
