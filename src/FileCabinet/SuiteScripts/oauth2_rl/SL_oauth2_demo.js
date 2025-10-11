/**
 * @NApiVersion 2.1
 * @NScriptType Suitelet
 */
'use strict'
//此界面主要用于测试netsuite 2.0 restlet 接口认证 demo
//证书性能考虑 PSS类型的证书，JWT生成需要15s左右，ES仅需2s左右，可根据不同加密要求，创建不同的密钥，并选择对应的加密方式
define(['N/file', 'N/record', 'N/https', 'N/auth', 'N/cache', 'N/certificateControl', 'N/crypto', 'N/crypto/certificate', 'N/encode', 'N/render', 'N/runtime', 'N/ui/serverWidget','./jsrsasign-all-min.js'],
    (file, record, https, auth, cache, certificateControl, crypto, mCryptoCert, encode, render, runtime,uis,jsSign) => {
        /**
         * Defines the Suitelet script trigger point.
         * @param {Object} scriptContext
         * @param {ServerRequest} scriptContext.request - Incoming request
         * @param {ServerResponse} scriptContext.response - Suitelet response
         * @since 2015.2
         */
        let req,res,params;
        const onRequest = (scriptContext) => {
            req = scriptContext.request;
            res = scriptContext.response;
            params = req.parameters;
            const form = uis.createForm({title: 'Netsuite Oauth2.0 Demo Page'});
            demoPage(form);
            if (req.method === 'POST') {
                try{
                    doPost(form);
                }catch (e) {
                    log.error({title: 'doPost error: ', details: e})
                }
            }

            res.writePage(form);
        }


        function demoPage(form) {
            //1:添加按钮
            // form.addButton({id:'custpage_request_rl',label: 'Request', functionName: 'requestNetsuitePort'});
            form.addSubmitButton({label: 'Request'})

            //2:添加group
            form.addFieldGroup({id: 'custpage_group_request',label: 'Request Info'});
            form.addFieldGroup({id: 'custpage_group_response',label: 'Response Info'});
            [
                {id: 'custpage_client_id', label: 'Client ID', type: 'text', source: '', defaultValue: params.custpage_client_id,container: 'custpage_group_request',isMandatory: true},
                {id: 'custpage_company', label: 'Company ID', type: 'text', source: '', defaultValue: params.custpage_company,container: 'custpage_group_request',isMandatory: true, displayType: 'entry'},
                {id: 'custpage_alg_method', label: 'Algorithm Method', type: 'text', source: '', defaultValue: params.custpage_alg_method,container: 'custpage_group_request',isMandatory: true},
                {id: 'custpage_certificate_id', label: 'CERTIFICATE ID', type: 'text', source: '', defaultValue: params.custpage_certificate_id,container: 'custpage_group_request',isMandatory: true},
                {id: 'custpage_scope', label: 'Scope', type: 'text', source: '', defaultValue: params.custpage_scope || 'restlets',container: 'custpage_group_request',isMandatory: true},
                {id: 'custpage_request_type', label: 'Request Type', type: 'select', source: '', defaultValue: params.custpage_request_type,container: 'custpage_group_request',isMandatory: true},
                {id: 'custpage_request_url', label: 'Request URL', type: 'text', source: '', defaultValue: params.custpage_request_url,container: 'custpage_group_request',isMandatory: true},
                {id: 'custpage_request_body', label: 'Request Body', type: 'longtext', source: '', defaultValue: params.custpage_request_body,container: 'custpage_group_request',isMandatory: true},

                {id: 'custpage_cost_time', label: 'Cost Time', type: 'float',displayType: 'inline',isMandatory: false, container: 'custpage_group_response'},
                {id: 'custpage_access_token', label: 'NS Access Token', type: 'longtext',displayType: 'entry',isMandatory: false, container: 'custpage_group_response'},
                {id: 'custpage_response', label: 'Restlet Response', type: 'longtext',displayType: 'inline',isMandatory: false, container: 'custpage_group_response'},
            ].forEach(f => {
                const fObj = form.addField(f);
                if (f.isMandatory) fObj.isMandatory = true;
                if (f.maxLength) fObj.maxLength = f.maxLength;
                if (f.displayType) fObj.updateDisplayType({displayType: f.displayType});
                if (f.breakType) fObj.updateBreakType({breakType: f.breakType});
                if (f.height && f.weight) fObj.updateDisplaySize({height: f.height, width: f.weight});
                if (f.layoutType) fObj.updateLayoutType({layoutType: f.layoutType});
                if (f.id === 'custpage_request_type') {
                    fObj.addSelectOption({value: '', text: ''});
                    fObj.addSelectOption({value: 'GET', text: 'GET'});
                    fObj.addSelectOption({value: 'POST', text: 'POST'});
                    fObj.addSelectOption({value: 'PUT', text: 'PUT'});
                    fObj.addSelectOption({value: 'DELETE', text: 'DELETE'});
                }
                if (f.defaultValue) fObj.defaultValue = f.defaultValue;
            })

            return form;
        }


        //oauth 2.0 请求
        function doPost(form) {
            const sd = new Date().getTime();
            try{
                log.audit({title: 'doPost accessToken: ', details: 'enter'})
                const accessToken = createAccessToken();
                form.getField({id: 'custpage_access_token'}).defaultValue = accessToken;
                log.audit({title: 'doPost accessToken: ', details: accessToken})

                /**
                 * Make an HTTPs request.  Access token goes in as a header.
                 */

                const headers ={
                    'Content-Type': 'application/json; charset=UTF-8',
                    'Accept': '*/*',
                    'Authorization': `Bearer ${accessToken}`
                };
                const response = https[params.custpage_request_type.toLowerCase()]({
                    url: params.custpage_request_url,
                    headers: headers,
                    body: params.custpage_request_body,
                });
                log.audit({title: 'doPost response: ' + response.code, details: response.body})
                form.getField({id: 'custpage_response'}).defaultValue = response;
                const ed = new Date().getTime();
                form.getField({id: 'custpage_cost_time'}).defaultValue = ed - sd;
            }catch (e) {
                log.error({title: 'doPost error: ', details: e})
                const ed = new Date().getTime();
                form.getField({id: 'custpage_response'}).defaultValue = e;
                form.getField({id: 'custpage_cost_time'}).defaultValue = ed - sd;
                return;
            }

        }


        function generateJWT(options) {
            // 设置头部信息
            const {privateKey,headers:header,payload} = options;
            // log.debug({title: 'generateJWT privateKey: ', details: privateKey})
            // log.debug({title: 'generateJWT header: ', details: header})
            // log.debug({title: 'generateJWT payload: ', details: payload})
            // 生成JWT
            const sd = Date.now();
            const jwtToken = KJUR.jws.JWS.sign(params.custpage_alg_method, header, payload, privateKey);
            log.audit({title: 'generateJWT jwtToken: ', details: jwtToken})
            const ed = Date.now();
            log.audit({title: 'generateJWT cost time: ', details: ed - sd})
            return jwtToken;
        }

        function createAccessToken(jwt) {
            const body  = {
                'grant_type': 'client_credentials',
                'client_assertion_type': 'urn:ietf:params:oauth:client-assertion-type:jwt-bearer',
                'client_assertion': generateJWT({
                    privateKey: file.load('./private.txt').getContents(),
                    headers: {
                        "alg": params.custpage_alg_method,  // Depends on the certificate and the hash algorithm you're using.
                        "kid": params.custpage_certificate_id,  // Certificate ID in the target account from OAuth 2.0 Client Credentials (M2M) Setup
                        "typ": "JWT",
                    },
                    payload: {
                        "iss": params.custpage_client_id,  // Client ID of the Integration in the target account
                        "scope": params.custpage_scope ? params.custpage_scope.split(',') : 'restlets',
                        "aud": `https://${params.custpage_company}.suitetalk.api.netsuite.com/services/rest/auth/oauth2/v1/token`,
                        'iat': Math.floor(Date.now() / 1000),
                        'exp': Math.floor(Date.now() / 1000) + 3600
                    },
                }),
            }

            log.audit({ title: "createAccessToken body: ", details: body})
            const bodyStr = Object.keys(body).map(key => `${encodeURIComponent(key)}=${encodeURIComponent(body[key])}`).join('&');
            log.audit({ title: "createAccessToken bodyStr: ", details: bodyStr})
            const response = https.post({
                // method: 'POST',
                url: `https://${params.custpage_company}.suitetalk.api.netsuite.com/services/rest/auth/oauth2/v1/token`,
                body: bodyStr,
                headers: {
                    'Content-Type': 'application/x-www-form-urlencoded',
                }
            });

            log.audit({ title: "createAccessToken Response: ", details: response});
            log.audit({ title: "createAccessToken Response: ", details: response.code + ': ' + response.body});
            if (response.code !== 200) {
                throw new Error(`${response.code}: ${response.body}`);
            }
            return JSON.parse(response.body).access_token;
        }


        return {onRequest}

    });
